import { Injectable } from "@nestjs/common";
import { errors, type TaskDetail } from "@ampm/core";
import { can } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { assertOpenTask, TaskAccess } from "./task-access.service.js";
import { TaskLinksRepository } from "./task-links.repository.js";
import { taskScope } from "./task-scope.js";
import { TasksRepository, type TaskRow } from "./tasks.repository.js";
import { TasksService } from "./tasks.service.js";

interface Pair {
  readonly taskId: string;
  readonly dependsOnTaskId: string;
}

/**
 * Whether one task waits for another, through any number of others between: making the second wait for the
 * first would then go round in a circle, and neither could ever start.
 *
 * @example
 * waitsFor([{ taskId: "a", dependsOnTaskId: "b" }], "a", "b"); // true
 */
export function waitsFor(pairs: readonly Pair[], from: string, to: string): boolean {
  const seen = new Set<string>();
  const next = [from];
  for (let id = next.pop(); id !== undefined; id = next.pop()) {
    if (id === to) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    next.push(...pairs.filter(({ taskId }) => taskId === id).map((pair) => pair.dependsOnTaskId));
  }
  return false;
}

/** This right is on their weddings alone, whatever else brings someone to the task (permission-matrix §5.13). */
function assertMayLink(
  principal: Principal,
  action: "create" | "delete",
  { projectId }: TaskRow,
): void {
  const target = { projectId: projectId ?? undefined };
  if (!can(toPolicyPrincipal(principal), `tasks.task_dependencies.${action}`, target)) {
    throw errors.forbidden();
  }
}

const refuse = (message: string) => errors.validation([{ path: "taskId", message }]);

/** What a task waits for (permission-matrix §5.13): other tasks of its own wedding, never round in a circle. */
@Injectable()
export class TaskLinksService {
  constructor(
    private readonly access: TaskAccess,
    private readonly repository: TasksRepository,
    private readonly links: TaskLinksRepository,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
  ) {}

  async add(principal: Principal, taskId: string, dependsOnTaskId: string): Promise<TaskDetail> {
    const actorId = staffId(principal);
    await this.access.change(principal, taskId, "update", async (task, tx) => {
      assertMayLink(principal, "create", task);
      assertOpenTask(task);
      await this.assertCanWait(principal, task, dependsOnTaskId, tx);
      const pair = { taskId, dependsOnTaskId };
      const { id } = await this.links.create(pair, actorId, tx);
      await this.record({ action: "create", id, task, after: pair }, tx);
    });
    return this.tasks.get(principal, taskId);
  }

  async remove(principal: Principal, taskId: string, dependsOnTaskId: string): Promise<TaskDetail> {
    const actorId = staffId(principal);
    await this.access.change(principal, taskId, "update", async (task, tx) => {
      assertMayLink(principal, "delete", task);
      const pair = { taskId, dependsOnTaskId };
      const id = await this.links.end(pair, actorId, tx);
      if (id === null) throw errors.notFound();
      await this.record({ action: "delete", id, task, before: pair }, tx);
    });
    return this.tasks.get(principal, taskId);
  }

  private async assertCanWait(
    principal: Principal,
    task: TaskRow,
    otherId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const { id, projectId } = task;
    if (otherId === id) throw refuse("A task can't wait for itself");
    const other = await this.repository.find(otherId, taskScope(principal), tx);
    if (!other || projectId === null || other.projectId !== projectId) {
      throw refuse("Choose another task of the same wedding");
    }
    if (other.closedAt !== null)
      throw refuse("That task is closed, so there is nothing to wait for");
    const pairs = await this.links.pairsOn(projectId, tx);
    if (pairs.some((pair) => pair.taskId === id && pair.dependsOnTaskId === otherId)) {
      throw errors.conflict("This task waits for that one already");
    }
    if (waitsFor(pairs, otherId, id)) {
      throw refuse("That one waits for this task, so neither could start");
    }
  }

  private async record(
    event: {
      readonly action: "create" | "delete";
      readonly id: string;
      readonly task: TaskRow;
      readonly before?: Pair;
      readonly after?: Pair;
    },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const { action, id, task, before = {}, after = {} } = event;
    const projectId = task.projectId ?? undefined;
    await this.audit.record(
      { action, entityType: "task_dependency", entityId: id, projectId, before, after },
      tx,
    );
  }
}

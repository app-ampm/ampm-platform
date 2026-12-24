import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";
import { canTask, type TaskAction, type TaskPeople } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { taskScope } from "./task-scope.js";
import { TasksRepository, type TaskRow } from "./tasks.repository.js";

/** What decides who reaches a stored task. */
export const peopleOf = (
  row: Pick<TaskRow, "projectId" | "ownerUserId" | "createdBy">,
): TaskPeople => ({
  projectId: row.projectId,
  ownerId: row.ownerUserId,
  creatorId: row.createdBy,
});

/** Refuses a change of a task that is done or cancelled: it is a record now (409). */
export function assertOpenTask({ status }: Pick<TaskRow, "status">): void {
  if (status === "cancelled") throw errors.conflict("This task is cancelled");
  if (status === "completed") {
    throw errors.conflict("This task is done. Open it again to change it");
  }
}

/** Refuses this action on a task its caller reads but may not change so (403). */
export function assertMay(principal: Principal, action: TaskAction, row: TaskRow): void {
  if (!canTask(toPolicyPrincipal(principal), action, peopleOf(row))) throw errors.forbidden();
}

/**
 * The way to one task: a task out of the caller's reach is the 404 of one that is not there, and every change
 * holds its wedding first and then the task, reads it again, and works on what it finds.
 */
@Injectable()
export class TaskAccess {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly tasks: TasksRepository,
  ) {}

  async require(principal: Principal, id: string): Promise<TaskRow> {
    const row = await this.tasks.find(id, taskScope(principal));
    if (!row) throw errors.notFound();
    return row;
  }

  /**
   * Runs one change of a task in a transaction, for someone who may do it (403) on a wedding that is still
   * open (409).
   *
   * @example
   * await this.access.change(principal, id, "update", async (row, tx) => { … });
   */
  async change<T>(
    principal: Principal,
    id: string,
    action: TaskAction,
    work: (row: TaskRow, tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    const { projectId } = await this.require(principal, id);
    return this.prisma.$transaction(async (tx) => {
      if (projectId !== null) await this.records.hold(projectId, tx);
      await this.tasks.lock(id, tx);
      const row = await this.tasks.find(id, taskScope(principal), tx);
      if (!row) throw errors.notFound();
      assertMay(principal, action, row);
      return work(row, tx);
    });
  }
}

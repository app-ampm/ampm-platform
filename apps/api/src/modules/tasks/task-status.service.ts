import { Injectable } from "@nestjs/common";
import { errors, type TaskDetail, type TaskMoveRequest, type TaskStatus } from "@ampm/core";
import { canMoveTask, hasTransition } from "@ampm/policy";

import { ChangedMeanwhile, type FromList } from "../../common/as-seen.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { peopleOf, TaskAccess } from "./task-access.service.js";
import { TaskLinksRepository } from "./task-links.repository.js";
import { TaskNotices } from "./task-notices.js";
import { TasksRepository, type TaskPatch, type TaskRow } from "./tasks.repository.js";
import { TasksService } from "./tasks.service.js";

/** A move of a task. From a phone's list (D-413) it says of which wedding, where the task stood and when it was made. */
export type TaskMove = TaskMoveRequest & {
  readonly made?: {
    readonly projectId: string;
    readonly seen: TaskStatus;
    readonly happenedAt: string;
  } & FromList;
};

const ENTITY = "task";
const CLOSING: readonly TaskStatus[] = ["completed", "cancelled"];

/** Why a task that is already there does not move there again. */
const ALREADY: Readonly<Record<TaskStatus, string>> = {
  not_started: "This task has not been started",
  in_progress: "This task is already under way",
  blocked: "This task is already marked as stuck",
  completed: "This task is already done",
  cancelled: "This task is cancelled",
};

/** Why no one makes this move, whoever they are. */
function noSuchMove(from: TaskStatus, to: TaskStatus): string {
  if (from === to || from === "cancelled") return ALREADY[from];
  if (from === "completed") return "This task is done. Open it again first";
  return "A task that was started does not go back to not started";
}

const notTheirs = (to: TaskStatus): string =>
  to === "cancelled"
    ? "Only whoever gave this task out, the wedding's Project Manager or a Super Admin can cancel it"
    : "Only whoever does this task, the wedding's Project Manager or a Super Admin can move it";

/** Whether a phone's move has nothing left to do. Refuses one of a task that stands otherwise than the phone saw. */
function isDone(row: TaskRow, { status, blockedReason, made }: TaskMove): boolean {
  if (made === undefined) return false;
  if (row.projectId !== made.projectId) throw errors.notFound();
  if (row.status === status && row.blockedReason === (blockedReason ?? null)) return true;
  if (row.status !== made.seen) throw new ChangedMeanwhile(row.status);
  return false;
}

/** The rules a move meets before it is written (permission-matrix §7, "Task"). */
function assertMoves(principal: Principal, row: TaskRow, to: TaskStatus): void {
  const { status: from } = row;
  if (!hasTransition(ENTITY, from, to)) throw errors.conflict(noSuchMove(from, to));
  if (!canMoveTask(toPolicyPrincipal(principal), peopleOf(row), from, to)) {
    throw errors.forbidden(notTheirs(to));
  }
  // One opened again was done before, whatever it once waited for.
  const starts = to === "in_progress" || to === "completed";
  if (starts && from !== "completed" && row.waitsFor.length > 0) {
    throw errors.conflict("This waits for another task that isn't done yet");
  }
}

/**
 * Where a task stands (permission-matrix §7): whoever does it moves it along, and so do its wedding's Project
 * Manager and a Super Admin; it is cancelled by whoever gave it out in place of whoever does it. One ticked
 * by mistake is opened again, and one that is cancelled stays so.
 */
@Injectable()
export class TaskStatusService {
  constructor(
    private readonly access: TaskAccess,
    private readonly repository: TasksRepository,
    private readonly tasks: TasksService,
    private readonly links: TaskLinksRepository,
    private readonly notices: TaskNotices,
    private readonly audit: AuditService,
  ) {}

  async move(principal: Principal, id: string, request: TaskMove): Promise<TaskDetail> {
    const { status, made } = request;
    const blockedReason = request.blockedReason ?? null;
    const actorId = staffId(principal);
    let isMoved = false;
    const moved = await this.access.change(principal, id, "read", async (row, tx) => {
      await made?.writeDown?.(tx);
      if (isDone(row, request)) return row;
      assertMoves(principal, row, status);
      const when = whenItHappened(made?.happenedAt, new Date(), row.createdAt);
      const closedAt = CLOSING.includes(status) ? when : null;
      const patch: TaskPatch = { status, blockedReason, closedAt };
      const changed = await this.repository.update(id, patch, actorId, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: ENTITY,
          entityId: id,
          projectId: row.projectId ?? undefined,
          before: { status: row.status, blockedReason: row.blockedReason },
          after: { status, blockedReason, ...(made && { happenedAt: when.toISOString() }) },
        },
        tx,
      );
      isMoved = true;
      return changed;
    });
    if (isMoved) await this.tell(moved, actorId);
    return this.tasks.detail(principal, moved);
  }

  private async tell(task: TaskRow, actorId: string): Promise<void> {
    if (task.status === "blocked") await this.notices.stuck(task, actorId);
    if (!CLOSING.includes(task.status)) return;
    await this.notices.ready(await this.links.freedBy(task.id), actorId);
  }
}

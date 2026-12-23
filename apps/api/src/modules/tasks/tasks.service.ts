import { Injectable } from "@nestjs/common";
import {
  dueFault,
  errors,
  hasDayPassed,
  type TaskCreateRequest,
  type TaskDetail,
  type TaskList,
  type TaskListQuery,
  type TaskOptions,
  type TaskOverview,
  type TaskOverviewQuery,
  type TaskRemoved,
  type TaskUpdateRequest,
} from "@ampm/core";
import { can, canTask, taskReach } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { assertOpenTask, TaskAccess } from "./task-access.service.js";
import { TaskFiles } from "./task-files.service.js";
import { TaskLinksRepository } from "./task-links.repository.js";
import { TaskNotices } from "./task-notices.js";
import { TaskPeople } from "./task-people.service.js";
import { taskScope } from "./task-scope.js";
import { TasksRepository, type TaskRow } from "./tasks.repository.js";
import { asSent, overviewOf, toData, toDetail, toPatch, toSummary } from "./tasks.view.js";

const READ_LINKS = "tasks.task_dependencies.read";

/** Refuses a day that is over already: whoever types one means another year or month. */
function assertDayAhead(day: string | null | undefined): void {
  if (day && hasDayPassed(day, new Date())) {
    throw errors.validation([{ path: "dueDate", message: "That day has passed" }]);
  }
}

/** A function of another wedding is refused by the key that ties a task's two together. */
async function withItsFunction<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw errors.validation([
        { path: "functionId", message: "Choose one of this wedding's functions" },
      ]);
    }
    throw error;
  }
}

/** Taking a day off takes its time with it, unless the edit says another. */
const withoutLoneTime = (request: TaskUpdateRequest): TaskUpdateRequest =>
  request.dueDate === null && request.dueTime === undefined
    ? { ...request, dueTime: null }
    : request;

/** The team's tasks (TW-70, TW-71): what is to do, by whom and when, for a wedding or for AMPM itself. */
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly access: TaskAccess,
    private readonly tasks: TasksRepository,
    private readonly links: TaskLinksRepository,
    private readonly files: TaskFiles,
    private readonly people: TaskPeople,
    private readonly notices: TaskNotices,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, query: TaskListQuery): Promise<TaskList> {
    const ownerId = query.who === "mine" ? staffId(principal) : undefined;
    const { rows, nextCursor } = await this.tasks.list(
      taskScope(principal),
      { ...query, ownerId },
      new Date(),
    );
    const unattended = await this.people.unattended(rows);
    return { items: rows.map((row) => toSummary(row, unattended)), nextCursor };
  }

  async overview(
    principal: Principal,
    { who, projectId }: TaskOverviewQuery,
  ): Promise<TaskOverview> {
    const scope = taskScope(principal);
    const ownerId = who === "mine" ? staffId(principal) : undefined;
    const [groups, names] = await Promise.all([
      this.tasks.dueCounts(scope, ownerId),
      this.tasks.weddingNames(scope),
    ]);
    return overviewOf(groups, names, projectId, new Date());
  }

  /** What the task form offers: the weddings it may be for, and whom it may be given to. */
  async options(principal: Principal, projectId: string | null): Promise<TaskOptions> {
    const caller = toPolicyPrincipal(principal);
    const canBeOnNoWedding = taskReach(caller, "create").own;
    if (projectId !== null) await this.records.readable(principal, projectId);
    const [weddings, people] = await Promise.all([
      this.records.openOnes(principal),
      projectId === null && !canBeOnNoWedding ? [] : this.people.choices(principal, projectId),
    ]);
    return { weddings, canBeOnNoWedding, people };
  }

  async get(principal: Principal, id: string): Promise<TaskDetail> {
    return this.detail(principal, await this.access.require(principal, id));
  }

  async create(principal: Principal, request: TaskCreateRequest): Promise<TaskDetail> {
    const { projectId, ownerUserId, dueDate } = request;
    const actorId = staffId(principal);
    await this.assertMayCreate(principal, request);
    await this.people.assertChoice(principal, projectId, ownerUserId);
    assertDayAhead(dueDate);
    const row = await withItsFunction(
      this.prisma.$transaction(async (tx) => {
        if (projectId !== null) await this.records.hold(projectId, tx);
        const made = await this.tasks.create(toData(request), actorId, tx);
        await this.record({ action: "create", row: made, after: request }, tx);
        return made;
      }),
    );
    await this.notices.given(row, ownerUserId, actorId);
    return this.detail(principal, row);
  }

  async update(principal: Principal, id: string, request: TaskUpdateRequest): Promise<TaskDetail> {
    const actorId = staffId(principal);
    let newOwner: string | undefined;
    const row = await withItsFunction(
      this.access.change(principal, id, "update", async (stored, tx) => {
        assertOpenTask(stored);
        const sent = asSent(stored);
        const changes = changesOf(sent, withoutLoneTime(request));
        if (!isChanged(changes)) return stored;
        await this.assertSound(principal, stored, changes.after);
        newOwner = changes.after.ownerUserId;
        const changed = await this.tasks.update(id, toPatch(changes.after), actorId, tx);
        await this.record({ action: "update", row: stored, ...changes }, tx);
        return changed;
      }),
    );
    if (newOwner !== undefined) await this.notices.given(row, newOwner, actorId);
    return this.detail(principal, row);
  }

  /** Takes off a task given out by mistake. One that was started is cancelled instead, and kept. */
  async remove(principal: Principal, id: string): Promise<TaskRemoved> {
    const actorId = staffId(principal);
    await this.access.change(principal, id, "delete", async (row, tx) => {
      if (row.status !== "not_started") {
        throw errors.conflict(
          "This task has been started. Cancel it instead, and its record is kept.",
        );
      }
      await this.links.endAll(id, actorId, tx);
      await this.tasks.update(id, { deletedAt: new Date() }, actorId, tx);
      await this.record({ action: "delete", row, before: { title: row.title } }, tx);
    });
    return { id };
  }

  /** A task as its page shows it to this reader. */
  async detail(principal: Principal, row: TaskRow): Promise<TaskDetail> {
    const caller = toPolicyPrincipal(principal);
    const target = { projectId: row.projectId ?? undefined };
    const [unattended, links, files] = await Promise.all([
      this.people.unattended([row]),
      can(caller, READ_LINKS, target) ? this.links.of(row.id) : null,
      this.files.of(row.id),
    ]);
    return toDetail(row, { unattended, links, files });
  }

  private async assertMayCreate(principal: Principal, request: TaskCreateRequest): Promise<void> {
    const { projectId, ownerUserId: ownerId } = request;
    const caller = toPolicyPrincipal(principal);
    if (projectId === null) {
      if (taskReach(caller, "create").own) return;
      throw errors.validation([{ path: "projectId", message: "Choose the wedding it is for" }]);
    }
    await this.records.readable(principal, projectId);
    if (!canTask(caller, "create", { projectId, ownerId, creatorId: staffId(principal) })) {
      throw errors.forbidden();
    }
  }

  private async assertSound(
    principal: Principal,
    stored: TaskRow,
    after: Partial<TaskUpdateRequest>,
  ): Promise<void> {
    const { dueDate, dueTime } = { ...asSent(stored), ...after };
    const fault = dueFault(dueDate, dueTime);
    if (fault) throw errors.validation([fault]);
    if (after.functionId && stored.projectId === null) {
      throw errors.validation([
        { path: "functionId", message: "This task is not for a wedding, so it has no function" },
      ]);
    }
    assertDayAhead(after.dueDate);
    if (after.ownerUserId !== undefined) {
      await this.people.assertChoice(principal, stored.projectId, after.ownerUserId);
    }
  }

  private async record(
    event: {
      readonly action: "create" | "update" | "delete";
      readonly row: TaskRow;
      readonly before?: unknown;
      readonly after?: unknown;
    },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const { action, row, before = {}, after = {} } = event;
    const projectId = row.projectId ?? undefined;
    await this.audit.record(
      { action, entityType: "task", entityId: row.id, projectId, before, after },
      tx,
    );
  }
}

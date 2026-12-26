import { Injectable } from "@nestjs/common";
import { indiaDate, taskWeekEnds, type TaskListQuery, type TaskState } from "@ampm/core";

import type { DaySpan } from "../../calendar/calendar-ask.js";
import { OPEN_TASK } from "../../db/open-changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import { NAMED_FUNCTION } from "../../db/wedding-functions.js";
import type { Prisma, TaskStatus } from "../../generated/prisma/client.js";

const PERSON = { select: { id: true, name: true } } as const;

const CLOSED_TASK: TaskStatus[] = ["completed", "cancelled"];

/** What a task waits for and is not done yet. */
const UNFINISHED = {
  where: { deletedAt: null, dependsOn: { deletedAt: null, status: { in: OPEN_TASK } } },
  select: { id: true },
} as const satisfies Prisma.Task$waitsForArgs;

const STEPS = {
  where: { deletedAt: null },
  orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  select: { id: true, title: true, dueDate: true, doneAt: true },
} as const satisfies Prisma.Task$stepsArgs;

/** What a list shows. The names come through the task's own relations (D-063), and nothing more of theirs. */
const TASK_SELECT = {
  id: true,
  projectId: true,
  functionId: true,
  title: true,
  description: true,
  ownerUserId: true,
  owner: PERSON,
  createdBy: true,
  creator: PERSON,
  createdAt: true,
  dueDate: true,
  dueTime: true,
  priority: true,
  status: true,
  blockedReason: true,
  closedAt: true,
  project: { select: { id: true, name: true, status: true, projectLeadUserId: true } },
  weddingFunction: NAMED_FUNCTION,
  steps: STEPS,
  waitsFor: UNFINISHED,
  change: { select: { kind: true } },
} as const satisfies Prisma.TaskSelect;

export type TaskRow = Prisma.TaskGetPayload<{ select: typeof TASK_SELECT }>;

/** What the team writes of a task, as it is stored. */
export type TaskData = Pick<
  Prisma.TaskUncheckedCreateInput,
  | "projectId"
  | "functionId"
  | "title"
  | "description"
  | "ownerUserId"
  | "dueDate"
  | "dueTime"
  | "priority"
>;

/** A change of a task: what the team edits, or where it stands. */
export type TaskPatch = Partial<Omit<TaskData, "projectId">> & {
  readonly status?: TaskStatus;
  readonly blockedReason?: string | null;
  readonly closedAt?: Date | null;
  readonly deletedAt?: Date;
};

/** A task of a wedding that nobody finished in time. */
export interface LateTaskRow {
  readonly id: string;
  readonly title: string;
  readonly projectId: string;
  readonly dueDate: Date;
}

/** One on the team's calendar. */
const DAY_SELECT = {
  id: true,
  title: true,
  projectId: true,
  ownerUserId: true,
  owner: PERSON,
  dueDate: true,
  dueTime: true,
} as const satisfies Prisma.TaskSelect;

type TaskDayRow = Prisma.TaskGetPayload<{ select: typeof DAY_SELECT }> & { readonly dueDate: Date };

/** How many open tasks a wedding, or none, has due on a day. */
export interface DueCount {
  readonly projectId: string | null;
  readonly dueDate: Date | null;
  readonly count: number;
}

function inState(state: TaskState): Prisma.TaskWhereInput {
  if (state === "any") return {};
  if (state === "open") return { status: { in: OPEN_TASK } };
  if (state === "closed") return { status: { in: CLOSED_TASK } };
  return { status: state };
}

/** The days each of the board's groups holds, by India's calendar (`taskWhen` says the same of one task). */
function dueWhen(when: NonNullable<TaskListQuery["when"]>, now: Date): Prisma.TaskWhereInput {
  const today = indiaDate(now);
  const weekEnds = storedDay(taskWeekEnds(now));
  const days = {
    late: { lt: today },
    today: { equals: today },
    due: { lte: today },
    week: { gt: today, lte: weekEnds },
    later: { gt: weekEnds },
    undated: { equals: null },
  } as const satisfies Record<typeof when, Prisma.DateTimeNullableFilter>;
  return { dueDate: days[when] };
}

/** The words are in the task's title, or in the name of its wedding or of who does it. */
function named(words: string): Prisma.TaskWhereInput {
  const like = { contains: words, mode: "insensitive" } as const;
  return { OR: [{ title: like }, { project: { name: like } }, { owner: { name: like } }] };
}

/** Open ones by when they are due, the most pressing first on a day; the rest by when they last closed or changed. */
function order(state: TaskState): Prisma.TaskOrderByWithRelationInput[] {
  if (state === "closed") return [{ closedAt: "desc" }, { id: "desc" }];
  if (state === "any") return [{ updatedAt: "desc" }, { id: "desc" }];
  return [
    { dueDate: { sort: "asc", nulls: "last" } },
    { dueTime: { sort: "asc", nulls: "last" } },
    { priority: "desc" },
    { id: "asc" },
  ];
}

/**
 * Queries on `tasks`. Every read takes the scope its service worked out for the caller (`taskScope`), and
 * every write the row its service has already locked.
 */
@Injectable()
export class TasksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    scope: Prisma.TaskWhereInput,
    query: TaskListQuery & { readonly ownerId?: string | undefined },
    now: Date,
  ): Promise<{ rows: TaskRow[]; nextCursor: string | null }> {
    const { cursor, limit, state, when, projectId, ownerId, q } = query;
    const found = await this.prisma.task.findMany({
      where: {
        AND: [
          scope,
          inState(state),
          when ? dueWhen(when, now) : {},
          projectId ? { projectId } : {},
          ownerId ? { ownerUserId: ownerId } : {},
          q ? named(q) : {},
        ],
      },
      orderBy: order(state),
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: TASK_SELECT,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  /** The open tasks of these weddings whose day has passed, the longest late first. */
  async late(
    scope: Prisma.TaskWhereInput,
    projectIds: readonly string[],
    now: Date,
  ): Promise<LateTaskRow[]> {
    const rows = await this.prisma.task.findMany({
      where: {
        AND: [scope, inState("open"), dueWhen("late", now), { projectId: { in: [...projectIds] } }],
      },
      orderBy: order("open"),
      select: { id: true, title: true, dueDate: true, projectId: true },
    });
    return rows.flatMap(({ projectId, dueDate, ...task }) =>
      projectId === null || dueDate === null ? [] : [{ ...task, projectId, dueDate }],
    );
  }

  /** Open tasks due on some days, of these weddings or of none, for the team's calendar (D-341). */
  async dueBetween(
    scope: Prisma.TaskWhereInput,
    projectIds: readonly string[],
    { from, to }: DaySpan,
  ): Promise<TaskDayRow[]> {
    const rows = await this.prisma.task.findMany({
      where: {
        AND: [
          scope,
          inState("open"),
          { dueDate: { gte: storedDay(from), lte: storedDay(to) } },
          { OR: [{ projectId: null }, { projectId: { in: [...projectIds] } }] },
        ],
      },
      orderBy: order("open"),
      select: DAY_SELECT,
    });
    return rows.flatMap(({ dueDate, ...task }) => (dueDate === null ? [] : [{ ...task, dueDate }]));
  }

  /** One task the caller's scope reaches; null is the 404 of one that is not there. */
  find(
    id: string,
    scope: Prisma.TaskWhereInput,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<TaskRow | null> {
    return tx.task.findFirst({ where: { AND: [scope, { id }] }, select: TASK_SELECT });
  }

  /** What these are called; one that is gone isn't there. */
  titles(projectId: string, ids: readonly string[]): Promise<{ id: string; title: string }[]> {
    return this.prisma.task.findMany({
      where: { id: { in: [...ids] }, projectId, deletedAt: null },
      select: { id: true, title: true },
    });
  }

  /** Holds a task still until the transaction ends, so two changes of it follow one another. */
  async lock(id: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT id FROM tasks WHERE id = ${id}::uuid FOR UPDATE`;
  }

  /** The open tasks in reach, counted by wedding and by the day they are due. */
  async dueCounts(scope: Prisma.TaskWhereInput, ownerId?: string): Promise<DueCount[]> {
    const groups = await this.prisma.task.groupBy({
      by: ["projectId", "dueDate"],
      where: { AND: [scope, inState("open"), ownerId ? { ownerUserId: ownerId } : {}] },
      _count: { _all: true },
    });
    return groups.map(({ projectId, dueDate, _count }) => ({
      projectId,
      dueDate,
      count: _count._all,
    }));
  }

  /** What the weddings of these tasks are called. */
  async weddingNames(scope: Prisma.TaskWhereInput): Promise<ReadonlyMap<string, string>> {
    const rows = await this.prisma.task.findMany({
      where: { AND: [scope, { projectId: { not: null } }] },
      distinct: ["projectId"],
      select: { project: PERSON },
    });
    return new Map(rows.flatMap(({ project }) => (project ? [[project.id, project.name]] : [])));
  }

  create(data: TaskData, actorId: string, tx: Prisma.TransactionClient): Promise<TaskRow> {
    return tx.task.create({ data: { ...data, createdBy: actorId }, select: TASK_SELECT });
  }

  update(
    id: string,
    patch: TaskPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<TaskRow> {
    return tx.task.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: TASK_SELECT,
    });
  }
}

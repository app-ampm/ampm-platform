import type {
  LinkedTask,
  MeResponse,
  TaskComment,
  TaskCounts,
  TaskDetail,
  TaskFile,
  TaskOptions,
  TaskOverview,
  TaskStep,
  TaskSummary,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { OTHER_WEDDING_ID, priyasMe, PRIYA_ID, WEDDING_ID } from "../weddings/weddings.test-utils";

/*
 * Test helpers for the tasks screens: a week's tasks on two weddings, one of them in full, and the answers
 * the API gives about them. Tests only.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000000f${suffix}`;

export const PRIYA = { id: PRIYA_ID, name: "Priya Manager" };
export const ZOYA = { id: id("0101"), name: "Zoya Creative" };
export const ANANYA = { id: WEDDING_ID, name: "Ananya & Kabir" };
export const KAPOOR = { id: OTHER_WEDDING_ID, name: "Kapoor and Shah" };
export const MEHENDI = { id: id("0201"), name: "Mehendi", typeKey: "mehendi" };

/** Priya's `/me`, or anyone else's: on both of the weddings here, which a Project Manager then runs. */
export const onBothWeddings = (me: MeResponse = priyasMe()): MeResponse => ({
  ...me,
  memberships: [WEDDING_ID, OTHER_WEDDING_ID].map((projectId) => ({
    projectId,
    projectRole: "staff",
    clientSide: null,
    canViewFinance: false,
    canApprove: false,
    canReadIdentity: false,
  })),
});

/** A task of Priya's on Ananya and Kabir's wedding, given out by Zoya, due on Monday. */
export function taskFixture(overrides: Partial<TaskSummary> = {}): TaskSummary {
  return {
    id: id("0001"),
    title: "Confirm the henna artist",
    status: "not_started",
    priority: "normal",
    dueDate: "2026-11-09",
    dueTime: null,
    owner: PRIYA,
    isUnattended: false,
    createdById: ZOYA.id,
    wedding: ANANYA,
    function: MEHENDI,
    steps: { done: 0, total: 0 },
    waitingFor: 0,
    blockedReason: null,
    closedAt: null,
    ...overrides,
  };
}

export const HENNA = taskFixture();
export const CHAIRS = taskFixture({
  id: id("0002"),
  title: "Send the seating plan",
  dueDate: "2026-11-04",
  status: "in_progress",
  function: null,
});
export const PERMIT = taskFixture({
  id: id("0003"),
  title: "Get the fire permit",
  dueDate: "2026-11-06",
  dueTime: "14:00",
  priority: "urgent",
  owner: ZOYA,
  wedding: KAPOOR,
  function: null,
});
export const OWN_WORK = taskFixture({
  id: id("0004"),
  title: "Renew the van’s insurance",
  dueDate: null,
  wedding: null,
  function: null,
});
export const DONE = taskFixture({
  id: id("0005"),
  title: "Book the florist",
  status: "completed",
  closedAt: "2026-11-05T09:00:00.000Z",
});
export const OPEN_TASKS = [CHAIRS, PERMIT, HENNA, OWN_WORK] as const;

export const COUNTS: TaskCounts = { late: 1, today: 1, week: 1, later: 0, undated: 1 };
export const overviewFixture = (overrides: Partial<TaskOverview> = {}): TaskOverview => ({
  counts: COUNTS,
  weddings: [
    { ...ANANYA, open: 2, late: 1 },
    { ...KAPOOR, open: 1, late: 0 },
  ],
  ...overrides,
});

export const stepFixture = (overrides: Partial<TaskStep> = {}): TaskStep => ({
  id: id("0301"),
  title: "Ask for two samples",
  dueDate: "2026-11-07",
  isDone: false,
  ...overrides,
});

export const linkedFixture = (overrides: Partial<LinkedTask> = {}): LinkedTask => ({
  id: PERMIT.id,
  title: PERMIT.title,
  status: "not_started",
  dueDate: "2026-11-06",
  owner: ZOYA,
  ...overrides,
});

export const fileFixture = (overrides: Partial<TaskFile> = {}): TaskFile => ({
  id: id("0401"),
  title: "Henna designs",
  mimeType: "application/pdf",
  sizeBytes: 1_258_291,
  addedById: ZOYA.id,
  addedAt: "2026-11-05T06:30:00.000Z",
  ...overrides,
});

export const commentFixture = (overrides: Partial<TaskComment> = {}): TaskComment => ({
  id: id("0501"),
  body: "She can do forty hands an hour.",
  author: ZOYA,
  // 09:20 on the device's own clock, which is what the page shows, whatever zone the tests run in.
  createdAt: new Date(2026, 10, 6, 9, 20).toISOString(),
  ...overrides,
});

export function taskDetailFixture(overrides: Partial<TaskDetail> = {}): TaskDetail {
  return {
    ...HENNA,
    description: "Forty guests want it before the lunch.",
    createdBy: ZOYA,
    createdAt: "2026-11-01T06:30:00.000Z",
    steps: [
      stepFixture({ id: id("0300"), title: "Get her number", dueDate: null, isDone: true }),
      stepFixture(),
    ],
    links: { waitsFor: [], holdsUp: [] },
    files: [fileFixture()],
    looksAgainAt: null,
    ...overrides,
  };
}

export const TASK_ID = HENNA.id;

export const optionsFixture = (overrides: Partial<TaskOptions> = {}): TaskOptions => ({
  weddings: [ANANYA, KAPOOR],
  canBeOnNoWedding: false,
  people: [
    { ...PRIYA, isOnTeam: true },
    { ...ZOYA, isOnTeam: false },
  ],
  ...overrides,
});

/**
 * The answers about the tasks, for `weddingsApi`: the week's list, its numbers, and the henna task in full.
 *
 *   weddingsApi(priyasMe(), taskRoutes({ "/tasks/overview": () => ok(overviewFixture()) }));
 */
export function taskRoutes(
  routes: Readonly<Record<string, Route>> = {},
  task: TaskDetail = taskDetailFixture(),
): Readonly<Record<string, Route>> {
  const one = `/tasks/${task.id}`;
  return {
    "/tasks": (init) =>
      ok(init?.method === "POST" ? task : { items: OPEN_TASKS, nextCursor: null }),
    "/tasks/overview": () => ok(overviewFixture()),
    "/tasks/options": () => ok(optionsFixture()),
    [one]: () => ok(task),
    [`${one}/status`]: () => ok(task),
    [`${one}/steps`]: () => ok(task),
    [`${one}/waits-for`]: () => ok(task),
    [`${one}/comments`]: (init) =>
      ok(
        init?.method === "POST"
          ? commentFixture()
          : { items: [commentFixture()], nextCursor: null },
      ),
    ...Object.fromEntries(
      task.steps.map((step): [string, Route] => [`${one}/steps/${step.id}`, () => ok(task)]),
    ),
    ...routes,
  };
}

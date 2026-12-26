import type { ClientWeddingView, TaskDetail, TaskList, WeddingProjectSummary } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { tasksSearch } from "./hooks/use-tasks";
import { weddingsPath } from "./hooks/use-weddings";
import { keptList, type KeptRecords } from "./kept-lists";

const ID = (end: number): string => `0192f3a0-7d3e-7b1a-9c2f-${String(end).padStart(12, "0")}`;
const KABIR = { id: ID(1), name: "Kabir" };
const MEERA = { id: ID(2), name: "Meera" };
const NOW = new Date("2027-02-12T06:00:00.000Z");

const wedding = (end: number, given: Partial<WeddingProjectSummary> = {}) =>
  ({
    ...{ id: ID(end), code: `W-${end}`, name: "Rhea & Aarav", status: "pre_production" },
    ...{ account: { id: ID(90), name: "Kapoor" }, projectLead: KABIR, destination: null },
    ...{ dateFrom: "2027-02-12", dateTo: "2027-02-14", datesTentative: false, changesToLookAt: 0 },
    ...given,
  }) as WeddingProjectSummary;
const RHEA = wedding(10);
const ANYA = wedding(11, { name: "Anya & Dev", projectLead: MEERA, status: "live" });

const task = (end: number, given: Partial<TaskDetail> = {}): TaskDetail => ({
  ...{ id: ID(end), title: `Task ${end}`, status: "not_started", priority: "normal" },
  ...{ dueDate: "2027-02-12", dueTime: null, owner: KABIR, isUnattended: false, function: null },
  ...{ createdById: null, createdBy: null, createdAt: NOW.toISOString(), description: null },
  ...{ wedding: { id: RHEA.id, name: RHEA.name }, steps: [], links: null, files: [] },
  ...{ blockedReason: null, closedAt: null, looksAgainAt: null, waitingFor: 0 },
  ...given,
});
const LATE = task(20, { title: "Ring the caterer", dueDate: "2027-02-11" });
const URGENT = task(21, { priority: "urgent" });
const DONE = task(22, { status: "completed", closedAt: "2027-02-12T05:00:00.000Z" });
const THEIRS = task(23, { owner: MEERA });
const OTHER = task(24, { wedding: { id: ANYA.id, name: ANYA.name }, dueDate: null });

const kept: KeptRecords = {
  ...{ weddings: [RHEA, ANYA], own: [], userId: KABIR.id, now: NOW },
  tasks: [task(25), OTHER, DONE, THEIRS, URGENT, LATE],
};
const idsOf = (path: string) =>
  (keptList(path, kept) as TaskList | null)?.items.map(({ id }) => id) ?? null;

describe("the weddings a phone lists without a signal (D-412)", () => {
  it("are those it keeps, narrowed as the page asked", () => {
    expect(idsOf(weddingsPath({ view: "coming_up" }))).toEqual([RHEA.id, ANYA.id]);
    expect(idsOf(weddingsPath({ view: "finished" }))).toEqual([]);
    expect(idsOf(weddingsPath({ status: "live" }))).toEqual([ANYA.id]);
    expect(idsOf(weddingsPath({ leadUserId: KABIR.id }))).toEqual([RHEA.id]);
    expect(idsOf(weddingsPath({ month: "2027-03" }))).toEqual([]);
    expect(idsOf(weddingsPath({ search: "anya" }))).toEqual([ANYA.id]);
  });

  it("has no second page, nor an answer to a question it doesn't know", () => {
    expect(keptList(weddingsPath({ cursor: ID(5) }), kept)).toBeNull();
    expect(keptList("/projects-admin/weddings?view=lost", kept)).toBeNull();
    expect(keptList("/leads", kept)).toBeNull();
  });

  it("are a family's own on theirs, and never the team's among them (D-417)", () => {
    const own = [{ id: RHEA.id, name: RHEA.name } as ClientWeddingView];
    expect(keptList("/projects/weddings", { ...kept, weddings: [], own })).toEqual({ items: own });
    expect(keptList("/projects/weddings", kept)).toEqual({ items: [] });
  });
});

describe("the tasks a phone lists without a signal", () => {
  it("are the person's own open ones, the soonest and most pressing first", () => {
    const asked = `/tasks${tasksSearch({ who: "mine", limit: 100, state: "open" })}`;
    expect(idsOf(asked)).toEqual([LATE.id, URGENT.id, ID(25), OTHER.id]);
  });

  it("are narrowed to a wedding, a word, a day or how far they are", () => {
    const mine = (more: object) => idsOf(`/tasks${tasksSearch({ who: "mine", ...more })}`);
    expect(mine({ projectId: ANYA.id })).toEqual([OTHER.id]);
    expect(mine({ q: "CATERER" })).toEqual([LATE.id]);
    expect(mine({ when: "due" })).toEqual([LATE.id, URGENT.id, ID(25)]);
    expect(mine({ when: "undated" })).toEqual([OTHER.id]);
    expect(mine({ state: "closed" })).toEqual([DONE.id]);
    expect(mine({ state: "blocked" })).toEqual([]);
  });

  it("are never everyone's: only the person's own are all there", () => {
    expect(idsOf(`/tasks${tasksSearch({ projectId: RHEA.id })}`)).toBeNull();
    expect(keptList("/tasks/overview", kept)).toBeNull();
  });

  it("are counted by when they are due, for the one wedding asked about", () => {
    const path = `/tasks/overview${tasksSearch({ who: "mine", projectId: RHEA.id })}`;
    expect(keptList(path, kept)).toEqual({
      counts: { late: 1, today: 2, week: 0, later: 0, undated: 0 },
      weddings: [
        { id: RHEA.id, name: RHEA.name, open: 3, late: 1 },
        { id: ANYA.id, name: ANYA.name, open: 1, late: 0 },
      ],
    });
  });

  it("show how far each is and what it still waits for", () => {
    const step = { title: "Step", dueDate: null };
    const steps = [
      { ...step, id: ID(50), isDone: true },
      { ...step, id: ID(51), isDone: false },
    ];
    const only = task(26, { steps, waitingFor: 1 });
    const list = keptList("/tasks?who=mine", { ...kept, tasks: [only] }) as TaskList;
    expect(list.items[0]).toMatchObject({ steps: { done: 1, total: 2 }, waitingFor: 1 });
  });
});

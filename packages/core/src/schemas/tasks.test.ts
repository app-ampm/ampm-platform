import { describe, expect, it } from "vitest";

import {
  dueFault,
  taskCreateRequest,
  taskListQuery,
  taskMoveRequest,
  taskStepUpdateRequest,
  taskUpdateRequest,
} from "./tasks";

const ID = "0192f3a0-7d3e-7b1a-9c2f-000000000001";
const OTHER = "0192f3a0-7d3e-7b1a-9c2f-000000000002";

const faults = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));

describe("taskCreateRequest", () => {
  it("needs a title and who does it, and fills in the rest", () => {
    expect(taskCreateRequest.parse({ title: "  Book the band ", ownerUserId: ID })).toEqual({
      title: "Book the band",
      ownerUserId: ID,
      projectId: null,
      functionId: null,
      description: null,
      dueDate: null,
      dueTime: null,
      priority: "normal",
    });
    expect(faults(taskCreateRequest.safeParse({ title: "" }))).toHaveProperty("ownerUserId");
  });

  it("asks for the day of a time, and the wedding of a function", () => {
    const given = { title: "Call", ownerUserId: ID, dueTime: "14:00", functionId: OTHER };
    expect(faults(taskCreateRequest.safeParse(given))).toEqual({
      dueDate: "Choose a day too",
      projectId: "Choose the wedding too",
    });
    expect(dueFault("2027-01-10", "14:00")).toBeNull();
  });
});

describe("taskUpdateRequest", () => {
  it("keeps to what is sent, and refuses to move the task to another wedding", () => {
    expect(taskUpdateRequest.parse({ dueDate: null })).toEqual({ dueDate: null });
    expect(taskUpdateRequest.safeParse({}).success).toBe(false);
    expect(taskUpdateRequest.safeParse({ projectId: ID }).success).toBe(false);
    expect(taskUpdateRequest.safeParse({ status: "completed" }).success).toBe(false);
  });
});

describe("taskMoveRequest", () => {
  it("asks why a task is stuck, and only then", () => {
    expect(faults(taskMoveRequest.safeParse({ status: "blocked" }))).toEqual({
      blockedReason: "Say what it is stuck on",
    });
    expect(taskMoveRequest.safeParse({ status: "blocked", blockedReason: "  " }).success).toBe(
      false,
    );
    const why = { status: "completed", blockedReason: "No reply" };
    expect(taskMoveRequest.safeParse(why).success).toBe(false);
    expect(taskMoveRequest.parse({ status: "completed" })).toEqual({ status: "completed" });
  });
});

describe("the other requests", () => {
  it("ticks a step alone", () => {
    expect(taskStepUpdateRequest.parse({ isDone: true })).toEqual({ isDone: true });
    expect(taskStepUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("lists what is open, everyone's, unless asked otherwise", () => {
    expect(taskListQuery.parse({})).toEqual({ who: "everyone", state: "open", limit: 50 });
    expect(taskListQuery.parse({ who: "mine", when: "due" })).toMatchObject({ when: "due" });
    expect(taskListQuery.safeParse({ when: "tomorrow" }).success).toBe(false);
  });
});

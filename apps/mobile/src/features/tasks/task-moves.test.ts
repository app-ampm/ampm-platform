import type { TaskSummary } from "@ampm/core";
import type { PolicyPrincipal } from "@ampm/policy";

import { openTaskMoves } from "./task-moves";

const WEDDING = { id: "w1", name: "Ananya & Kabir" };
const person = (userId: string, role: "SA" | "PM" | "CD" | "SM"): PolicyPrincipal => ({
  type: "staff",
  userId,
  roles: [role],
  projectIds: role === "PM" || role === "CD" ? [WEDDING.id] : [],
});
const task = (extra: Partial<TaskSummary> = {}) => ({
  status: "not_started" as const,
  owner: { id: "dev", name: "Dev" },
  createdById: "priya",
  wedding: WEDDING,
  waitingFor: 0,
  ...extra,
});
const DEV = person("dev", "CD");
const PRIYA = person("priya", "PM");

describe("the moves open on a task", () => {
  it("whoever does it starts, finishes or gets stuck; whoever gave it out also cancels", () => {
    expect(openTaskMoves(DEV, task())).toEqual(["finish", "start", "stick"]);
    expect(openTaskMoves(PRIYA, task())).toEqual(["finish", "start", "stick", "cancel", "remove"]);
  });

  it("is none for a colleague on the wedding, or before `/me` answers", () => {
    expect(openTaskMoves(person("zoya", "CD"), task())).toEqual([]);
    expect(openTaskMoves(null, task())).toEqual([]);
  });

  it("can't start or finish while it waits for another", () => {
    expect(openTaskMoves(DEV, task({ waitingFor: 1 }))).toEqual(["stick"]);
  });

  it("goes on from stuck, and opens again from done", () => {
    expect(openTaskMoves(DEV, task({ status: "blocked" }))).toEqual(["finish", "resume"]);
    expect(openTaskMoves(DEV, task({ status: "completed" }))).toEqual(["reopen"]);
    expect(openTaskMoves(PRIYA, task({ status: "cancelled" }))).toEqual([]);
  });

  it("is taken off only before it is started", () => {
    expect(openTaskMoves(person("asha", "SA"), task({ status: "in_progress" }))).not.toContain(
      "remove",
    );
  });
});

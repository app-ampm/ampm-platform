import { describe, expect, it } from "vitest";

import type { PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";
import { canMoveTask, canTask, taskReach, type TaskPeople } from "./tasks";

const ME = "u-1";
const OTHER = "u-2";
const OURS = "p-ours";
const THEIRS = "p-theirs";

const staff = (role: StaffRole, projectIds: readonly string[] = [OURS]): PolicyPrincipal => ({
  type: "staff",
  userId: ME,
  roles: [role],
  projectIds,
});

const task = (people: Partial<TaskPeople> = {}): TaskPeople => ({
  projectId: OURS,
  ownerId: OTHER,
  creatorId: OTHER,
  ...people,
});

describe("who reaches a task (permission-matrix §5.13)", () => {
  it("gives a Super Admin every one, and deletes any", () => {
    const admin = staff("SA", []);
    for (const projectId of [OURS, THEIRS, null]) {
      for (const action of ["read", "create", "update", "delete"] as const) {
        expect(canTask(admin, action, task({ projectId }))).toBe(true);
      }
    }
  });

  it("gives a Project Manager, and each team on a wedding, every task of it", () => {
    for (const role of ["PM", "CD", "VC", "RG", "HL"] as const) {
      expect(canTask(staff(role), "read", task()), role).toBe(true);
      expect(canTask(staff(role), "update", task()), role).toBe(true);
      expect(canTask(staff(role), "read", task({ projectId: THEIRS })), role).toBe(false);
      expect(canTask(staff(role), "delete", task()), role).toBe(role === "PM");
    }
  });

  it("takes a wedding's tasks from someone who left it, their own among them (AC-06.5)", () => {
    const left = staff("CD", []);
    expect(canTask(left, "read", task({ ownerId: ME }))).toBe(false);
    expect(canMoveTask(left, task({ ownerId: ME }), "not_started", "completed")).toBe(false);
    expect(canTask(left, "read", task({ projectId: null, ownerId: ME }))).toBe(true);
    expect(canTask(left, "read", task({ projectId: null }))).toBe(false);
  });

  it("gives Sales, Hotels and Finance their own, those they do and those they gave out", () => {
    for (const role of ["SM", "HT", "FA"] as const) {
      const person = staff(role, []);
      expect(canTask(person, "read", task({ ownerId: ME })), role).toBe(true);
      expect(canTask(person, "update", task({ creatorId: ME })), role).toBe(true);
      expect(canTask(person, "read", task()), role).toBe(false);
      expect(canTask(person, "delete", task({ ownerId: ME })), role).toBe(false);
    }
  });

  it("adds what each role gives to someone with two", () => {
    const both: PolicyPrincipal = { ...staff("PM"), roles: ["PM", "SM"] };
    expect(taskReach(both, "read")).toEqual({
      all: false,
      onTheirWeddings: true,
      own: true,
      ownOnNoWedding: true,
    });
    expect(canTask(both, "read", task({ projectId: THEIRS, ownerId: ME }))).toBe(true);
    expect(canTask(both, "read", task())).toBe(true);
    expect(canTask(both, "read", task({ projectId: THEIRS }))).toBe(false);
  });

  it("gives nobody outside AMPM any", () => {
    for (const type of ["client", "guest", "demo", "system"] as const) {
      const principal = { type, userId: ME, projectIds: [OURS] };
      expect(canTask(principal, "read", task({ ownerId: ME })), type).toBe(false);
    }
  });
});

describe("who moves a task (permission-matrix §7)", () => {
  const mine = task({ ownerId: ME });
  const givenOut = task({ creatorId: ME });

  it("lets its owner start, stop, finish and open it again, and not cancel it", () => {
    const person = staff("CD");
    expect(canMoveTask(person, mine, "not_started", "in_progress")).toBe(true);
    expect(canMoveTask(person, mine, "in_progress", "blocked")).toBe(true);
    expect(canMoveTask(person, mine, "blocked", "completed")).toBe(true);
    expect(canMoveTask(person, mine, "completed", "in_progress")).toBe(true);
    expect(canMoveTask(person, mine, "in_progress", "cancelled")).toBe(false);
  });

  it("lets whoever gave it out cancel it, and not do it for its owner", () => {
    const person = staff("SM", []);
    expect(canMoveTask(person, givenOut, "in_progress", "cancelled")).toBe(true);
    expect(canMoveTask(person, givenOut, "in_progress", "completed")).toBe(false);
  });

  it("lets the wedding's Project Manager and a Super Admin do both", () => {
    for (const person of [staff("PM"), staff("SA", [])]) {
      expect(canMoveTask(person, task(), "in_progress", "completed")).toBe(true);
      expect(canMoveTask(person, task(), "blocked", "cancelled")).toBe(true);
    }
    const elsewhere = task({ projectId: THEIRS });
    expect(canMoveTask(staff("PM"), elsewhere, "in_progress", "completed")).toBe(false);
  });

  it("opens nothing that was cancelled", () => {
    expect(canMoveTask(staff("SA", []), task(), "cancelled", "in_progress")).toBe(false);
  });
});

import { GUESTS_FEATURE, type MeResponse } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { isKeptList } from "./kept-lists";
import {
  keptPartsFor,
  keptPath,
  keptUnder,
  oneFunctionAt,
  programmePath,
  weddingOf,
} from "./kept-paths";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const TASK = "0192f3a0-7d3e-7b1a-9c2f-0000000000b1";
const base = keptPath(ID, "");

describe("what of a wedding a phone keeps (D-412)", () => {
  it("is the wedding, its functions, and what its day is run by", () => {
    const parts = [
      "",
      "/functions",
      "/readiness",
      "/run-of-show",
      "/incidents",
      "/roster",
    ] as const;
    for (const part of parts) expect(weddingOf(keptPath(ID, part), null)).toBe(ID);
    expect(weddingOf(`${base}/travel/arrivals?date=2027-02-13`, null)).toBe(ID);
  });

  it("is never what it costs, what is talked of it, or anything under a part of it", () => {
    const others = [
      "/budget",
      "/payments",
      "/bills",
      "/approvals",
      "/guests",
      "/files",
      "/changes",
    ];
    const under = ["/production/fees", "/travel/waiting?direction=arrival", "/roster/link", "?a=1"];
    for (const other of [...others, ...under]) expect(weddingOf(`${base}${other}`, 1)).toBeNull();
    for (const path of ["/me", "/tasks", "/tasks?who=mine", `/hotels?projectId=${ID}`]) {
      expect(weddingOf(path, null)).toBeNull();
    }
  });

  it("is a task only where the task says which wedding it is of", () => {
    expect(weddingOf(`/tasks/${TASK}`, { id: TASK })).toBeNull();
  });

  it("is one function and what happens at it, and nothing else of a function", () => {
    const one = `${base}/functions/${TASK}`;
    expect(weddingOf(one, null)).toBe(ID);
    expect(weddingOf(programmePath(ID, TASK), null)).toBe(ID);
    expect(weddingOf(`${one}/status`, null)).toBeNull();
    expect(oneFunctionAt(one)).toEqual({ listPath: `${base}/functions`, functionId: TASK });
    expect(oneFunctionAt(programmePath(ID, TASK))).toBeNull();
  });

  it("knows the lists it puts together from everything else", () => {
    expect(isKeptList("/projects-admin/weddings?view=coming_up&limit=50")).toBe(true);
    expect(isKeptList("/tasks/overview?who=mine")).toBe(true);
    for (const path of [base, `/tasks/${TASK}`, "/projects-admin/weddings/counts"]) {
      expect(isKeptList(path)).toBe(false);
    }
  });
});

describe("what a phone asks for ahead", () => {
  const me = (role: MeResponse["roles"][number], features: string[] = []): MeResponse => ({
    principal: {
      ...{ type: "staff", userId: ID, name: "Kabir", email: null, phone: null },
      ...{ status: "active", lastLoginAt: null },
    },
    ...{ roles: [role], customRoles: [], customCapabilities: [], features, memberships: [] },
    ...{ entitlements: { items: [] } as never, isDemo: false },
  });

  it("is only what the person's role reads, and the guests' journeys only while guests are on", () => {
    expect(keptPartsFor(me("PM"))).not.toContain("/travel");
    expect(keptPartsFor(me("PM", [GUESTS_FEATURE]))).toContain("/travel");
    const door = ["/check-ins", "/check-in-list"];
    expect(keptPartsFor(me("PM", [GUESTS_FEATURE]))).toEqual(expect.arrayContaining(door));
    expect(keptPartsFor(me("VC", [GUESTS_FEATURE]))).not.toContain("/check-ins");
    expect(keptPartsFor(me("FA"))).not.toContain("/readiness");
  });

  it("goes under two of the parts: each function's programme, and the days of the arrivals", () => {
    const under = keptUnder(ID, me("PM", [GUESTS_FEATURE])).filter((path) => path.includes("*"));
    expect(under).toEqual([programmePath(ID, "*"), `${base}/travel/arrivals*`]);
    expect(keptUnder(ID, me("PM")).filter((path) => path.includes("arrivals"))).toEqual([]);
  });
});

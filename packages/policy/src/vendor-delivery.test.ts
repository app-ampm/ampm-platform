import { describe, expect, it } from "vitest";

import type { PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";
import { canTransition } from "./transitions";
import {
  canFinishVendor,
  canReadDeliverables,
  canReadVendorWork,
  deliverableMoves,
  isDeliverableMove,
  vendorNextStanding,
} from "./vendor-delivery";

const HERE = "0192f3a0-0000-7000-8000-000000000001";
const ELSEWHERE = "0192f3a0-0000-7000-8000-000000000002";
const staff = (role: StaffRole): PolicyPrincipal => ({
  type: "staff",
  userId: "0192f3a0-0000-7000-8000-000000000009",
  roles: [role],
  projectIds: [HERE],
});

describe("who reads what a vendor has to bring (permission-matrix §5.8)", () => {
  it.each(["SA", "VC"] as const)("%s reads it on every wedding", (role) => {
    expect(canReadDeliverables(staff(role), HERE)).toBe(true);
    expect(canReadDeliverables(staff(role), ELSEWHERE)).toBe(true);
  });

  it.each(["PM", "CD", "HL"] as const)("%s reads it on their own weddings", (role) => {
    expect(canReadDeliverables(staff(role), HERE)).toBe(true);
    expect(canReadDeliverables(staff(role), ELSEWHERE)).toBe(false);
  });

  it.each(["SM", "HT", "RG", "FA"] as const)("%s doesn’t read it", (role) => {
    expect(canReadDeliverables(staff(role), HERE)).toBe(false);
  });

  it("is never a client’s", () => {
    const client = { type: "client", userId: "c", projectIds: [HERE] } as const;
    expect(canReadDeliverables(client, HERE)).toBe(false);
  });
});

describe("who reads what vendors do over all AMPM’s weddings", () => {
  it("is whoever reads every wedding’s vendors and AMPM’s contracts with them", () => {
    const roles = ["SA", "SM", "HT", "PM", "CD", "VC", "RG", "HL", "FA"] as const;
    const readers = roles.filter((role) => canReadVendorWork(staff(role)));
    expect(readers).toEqual(["SA", "VC", "FA"]);
  });
});

describe("moving a deliverable (permission-matrix §7)", () => {
  it("lets Hospitality mark what arrived, and nothing else", () => {
    expect(deliverableMoves(staff("HL"), HERE, "pending")).toEqual(["delivered"]);
    expect(deliverableMoves(staff("HL"), HERE, "delivered")).toEqual([]);
    expect(deliverableMoves(staff("HL"), ELSEWHERE, "pending")).toEqual([]);
  });

  it("leaves accepting and sending back to the wedding’s Project Manager", () => {
    expect(deliverableMoves(staff("PM"), HERE, "delivered")).toEqual([
      "accepted",
      "in_progress",
      "rejected",
    ]);
    expect(deliverableMoves(staff("PM"), HERE, "accepted")).toEqual(["rejected"]);
    for (const role of ["VC", "SA"] as const) {
      expect(deliverableMoves(staff(role), HERE, "delivered")).toEqual(["in_progress"]);
      expect(deliverableMoves(staff(role), HERE, "accepted")).toEqual([]);
    }
  });

  it("tells a move nobody makes from one this person may not", () => {
    expect(isDeliverableMove("pending", "accepted")).toBe(false);
    expect(isDeliverableMove("delivered", "accepted")).toBe(true);
  });
});

describe("where a chosen vendor stands", () => {
  const CASES = [
    ["selected", { isSigned: false, isUnderWay: false }, null],
    ["selected", { isSigned: false, isUnderWay: true }, null],
    ["selected", { isSigned: true, isUnderWay: true }, "contracted"],
    ["contracted", { isSigned: true, isUnderWay: false }, null],
    ["contracted", { isSigned: true, isUnderWay: true }, "delivering"],
    ["contracted", { isSigned: false, isUnderWay: false }, "selected"],
    ["delivering", { isSigned: true, isUnderWay: false }, null],
    ["delivering", { isSigned: false, isUnderWay: true }, "selected"],
  ] as const;

  it.each(CASES)("%s with %o goes to %s", (from, facts, to) => {
    expect(vendorNextStanding(from, facts)).toBe(to);
    if (to === null) return;
    expect(canTransition({ type: "system" }, "vendor_assignment", from, to)).not.toBeNull();
  });

  it.each(["option", "shortlisted", "completed", "declined", "cancelled"] as const)(
    "never moves one that is %s",
    (status) => {
      expect(vendorNextStanding(status, { isSigned: true, isUnderWay: true })).toBeNull();
      expect(vendorNextStanding(status, { isSigned: false, isUnderWay: false })).toBeNull();
    },
  );

  it("lets only the wedding’s Project Manager say one is finished, once it is at work", () => {
    const at = { projectId: HERE, status: "delivering" } as const;
    expect(canFinishVendor(staff("PM"), at)).toBe(true);
    expect(canFinishVendor(staff("PM"), { ...at, projectId: ELSEWHERE })).toBe(false);
    expect(canFinishVendor(staff("PM"), { ...at, status: "contracted" })).toBe(false);
    for (const role of ["SA", "VC", "HL", "FA"] as const) {
      expect(canFinishVendor(staff(role), at)).toBe(false);
    }
  });
});

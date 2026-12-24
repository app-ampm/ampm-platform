import { describe, expect, it } from "vitest";

import {
  budgetReach,
  canCorrectApprovedAmount,
  costReach,
  reachesLine,
  type BudgetReach,
} from "./budget";
import type { PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";

const OWN = "p-ours";
const OTHER = "p-theirs";

const staff = (...roles: StaffRole[]): PolicyPrincipal => ({
  type: "staff",
  userId: "u-1",
  roles,
  projectIds: [OWN],
});
const ALL = { all: true, sides: ["hotel", "vendor"] };
const NONE = { all: false, sides: [] };
/** Two limited grants together: both sides, and still not a line nobody has put on one. */
const ALL_SIDES: BudgetReach = { all: false, sides: ["hotel", "vendor"] };

describe("who reaches which lines of a budget (permission-matrix §5.7)", () => {
  it("gives the whole of it to Finance and the Super Admin, and to a team's roles on their wedding", () => {
    for (const role of ["SA", "FA"] as const) {
      expect(budgetReach(staff(role), "read", OTHER), role).toEqual(ALL);
    }
    for (const role of ["PM", "CD", "HL"] as const) {
      expect(budgetReach(staff(role), "read", OWN), role).toEqual(ALL);
      expect(budgetReach(staff(role), "read", OTHER), role).toEqual(NONE);
    }
    for (const role of ["SM", "RG"] as const) {
      expect(budgetReach(staff(role), "read", OWN), role).toEqual(NONE);
    }
  });

  it("keeps the hotel team to what hotels sell, on any wedding, and vendors to theirs on their own", () => {
    const hotel = { all: false, sides: ["hotel"] };
    const vendor = { all: false, sides: ["vendor"] };
    expect(budgetReach(staff("HT"), "update", OTHER)).toEqual(hotel);
    expect(budgetReach(staff("VC"), "update", OWN)).toEqual(vendor);
    expect(budgetReach(staff("VC"), "update", OTHER)).toEqual(NONE);
    expect(budgetReach(staff("HT", "VC"), "read", OWN)).toEqual(ALL_SIDES);
    for (const role of ["HT", "VC"] as const) {
      expect(budgetReach(staff(role), "create", OWN), role).toEqual(NONE);
      expect(budgetReach(staff(role), "share", OWN), role).toEqual(NONE);
    }
  });

  it("lets a line on no side be reached only by those who reach them all", () => {
    expect(reachesLine(ALL_SIDES, null)).toBe(false);
    expect(reachesLine({ all: true, sides: [] }, null)).toBe(true);
    expect(reachesLine({ all: false, sides: ["hotel"] }, "vendor")).toBe(false);
  });

  it("lets only the Super Admin take a line off", () => {
    expect(budgetReach(staff("SA"), "delete", OWN).all).toBe(true);
    for (const role of ["FA", "PM"] as const) {
      expect(budgetReach(staff(role), "delete", OWN), role).toEqual(NONE);
    }
  });
});

describe("who knows what a line costs AMPM", () => {
  it("is Finance, the Super Admin, the Project Manager, and each buying team on its side", () => {
    for (const role of ["SA", "FA", "PM"] as const) {
      expect(costReach(staff(role), "read", OWN), role).toEqual(ALL);
      expect(costReach(staff(role), "update", OWN), role).toEqual(ALL);
    }
    expect(costReach(staff("HT"), "read", OWN).sides).toEqual(["hotel"]);
    expect(costReach(staff("VC"), "read", OWN).sides).toEqual(["vendor"]);
    for (const role of ["CD", "HL", "SM", "RG"] as const) {
      expect(costReach(staff(role), "read", OWN), role).toEqual(NONE);
    }
  });
});

describe("who corrects an approved amount (AC-36.2)", () => {
  it("is Finance alone", () => {
    expect(canCorrectApprovedAmount(staff("FA"))).toBe(true);
    expect(canCorrectApprovedAmount(staff("PM", "FA"))).toBe(true);
    for (const role of ["SA", "PM", "HT", "VC", "CD"] as const) {
      expect(canCorrectApprovedAmount(staff(role)), role).toBe(false);
    }
    expect(canCorrectApprovedAmount({ ...staff("FA"), type: "client" })).toBe(false);
  });
});

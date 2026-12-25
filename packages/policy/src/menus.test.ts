import type { VersionStatus } from "@ampm/core";
import { describe, expect, it } from "vitest";

import type { PolicyPrincipal } from "./engine";
import { canCloseMenu, canPricePlates, canReopenMenu, menuExtras, menuStanding } from "./menus";
import type { StaffRole } from "./roles";
import { hasTransition } from "./transitions";

const PROJECT = "p-1";

const versions = (...statuses: VersionStatus[]) =>
  statuses.map((status, index) => ({ status, versionNumber: index + 1 }));

const staff = (role: StaffRole, projectIds: readonly string[] = [PROJECT]): PolicyPrincipal => ({
  type: "staff",
  userId: "s-1",
  roles: [role],
  projectIds,
});

describe("where a menu's versions put it (permission-matrix §7, D-378)", () => {
  it.each([
    [[], "draft"],
    [["draft"], "draft"],
    [["shared"], "review"],
    [["revision_requested"], "draft"],
    [["approved"], "approved"],
    [["approved", "draft"], "draft"],
    [["approved", "shared"], "review"],
  ] satisfies [VersionStatus[], string][])("%j is %s", (statuses, expected) => {
    expect(menuStanding(versions(...statuses))).toBe(expected);
  });

  it("stands nowhere the document has no way to", () => {
    const before = menuStanding(versions("approved", "draft"));
    const after = menuStanding(versions("approved", "shared"));
    expect(hasTransition("menu", before, after)).toBe(true);
  });
});

describe("who puts a menu away, and brings it back", () => {
  it("is the Project Manager or the Super Admin, on their own weddings", () => {
    const at = { projectId: PROJECT, status: "review" } as const;
    expect(canCloseMenu(staff("PM"), at)).toBe(true);
    expect(canCloseMenu(staff("SA", []), at)).toBe(true);
    expect(canCloseMenu(staff("PM", ["p-2"]), at)).toBe(false);
    for (const role of ["VC", "CD", "RG", "HL", "FA", "SM", "HT"] as const) {
      expect(canCloseMenu(staff(role), at), role).toBe(false);
    }
  });

  it("brings back only one that is away", () => {
    const away = { projectId: PROJECT, status: "closed" } as const;
    expect(canReopenMenu(staff("PM"), away)).toBe(true);
    expect(canCloseMenu(staff("PM"), away)).toBe(false);
    expect(canReopenMenu(staff("PM"), { ...away, status: "approved" })).toBe(false);
    expect(canReopenMenu(staff("VC"), away)).toBe(false);
  });
});

describe("what is read of a menu beside its dishes", () => {
  it.each([
    ["SA", { price: true, vendor: true, numbers: true }],
    ["PM", { price: true, vendor: true, numbers: true }],
    ["VC", { price: true, vendor: true, numbers: true }],
    ["HL", { price: true, vendor: true, numbers: true }],
    ["CD", { price: true, vendor: true, numbers: false }],
    ["RG", { price: false, vendor: false, numbers: true }],
  ] as const)("%s", (role, expected) => {
    expect(menuExtras(staff(role), PROJECT)).toEqual(expected);
  });

  it("is nothing on a wedding of somebody else's", () => {
    const nothing = { price: false, vendor: false, numbers: false };
    expect(menuExtras(staff("PM", ["p-2"]), PROJECT)).toEqual(nothing);
  });

  it("lets those who change the budget write what a plate costs", () => {
    expect(canPricePlates(staff("PM"), PROJECT)).toBe(true);
    expect(canPricePlates(staff("VC"), PROJECT)).toBe(true);
    expect(canPricePlates(staff("HL"), PROJECT)).toBe(false);
    expect(canPricePlates(staff("PM", ["p-2"]), PROJECT)).toBe(false);
  });
});

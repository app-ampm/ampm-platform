import type { VersionStatus } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { canBringDesignBack, canPutDesignAway, designStanding } from "./designs";
import type { PolicyPrincipal } from "./engine";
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

describe("where a design's versions put it (permission-matrix §7, D-336)", () => {
  it.each([
    [[], "briefing"],
    [["draft"], "in_progress"],
    [["shared"], "review"],
    [["approved"], "approved"],
    [["approved", "draft"], "in_progress"],
  ] satisfies [VersionStatus[], string][])("%j is %s", (statuses, expected) => {
    expect(designStanding(versions(...statuses))).toBe(expected);
  });

  it("stands nowhere the document has no way to", () => {
    const before = designStanding(versions("approved", "draft"));
    const after = designStanding(versions("approved", "shared"));
    expect(hasTransition("design_item", before, after)).toBe(true);
  });
});

describe("who puts a design away, and brings it back", () => {
  it("is the creative lead, the Project Manager or the Super Admin, on their own weddings", () => {
    const at = { projectId: PROJECT, status: "review" } as const;
    expect(canPutDesignAway(staff("CD"), at)).toBe(true);
    expect(canPutDesignAway(staff("PM"), at)).toBe(true);
    expect(canPutDesignAway(staff("SA", []), at)).toBe(true);
    expect(canPutDesignAway(staff("CD", ["p-2"]), at)).toBe(false);
    for (const role of ["VC", "RG", "HL", "FA", "SM", "HT"] as const) {
      expect(canPutDesignAway(staff(role), at), role).toBe(false);
    }
  });

  it("brings back only one that is away", () => {
    const away = { projectId: PROJECT, status: "archived" } as const;
    expect(canBringDesignBack(staff("CD"), away)).toBe(true);
    expect(canPutDesignAway(staff("CD"), away)).toBe(false);
    expect(canBringDesignBack(staff("CD"), { ...away, status: "approved" })).toBe(false);
    expect(canBringDesignBack(staff("VC"), away)).toBe(false);
  });
});

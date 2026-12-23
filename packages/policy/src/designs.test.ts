import type { DesignVersionStatus } from "@ampm/core";
import { describe, expect, it } from "vitest";

import {
  canBringDesignBack,
  canPutDesignAway,
  designCurrent,
  designStanding,
  designTalkedAbout,
} from "./designs";
import type { PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";
import { hasTransition } from "./transitions";

const PROJECT = "p-1";

const versions = (...statuses: DesignVersionStatus[]) =>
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
    [["revision_requested"], "in_progress"],
    [["rejected"], "in_progress"],
    [["withdrawn"], "in_progress"],
    [["approved"], "approved"],
    // The one they are deciding on counts before the one the team has begun.
    [["shared", "draft"], "review"],
    [["approved", "draft"], "in_progress"],
    [["approved", "shared"], "review"],
    [["approved", "rejected"], "in_progress"],
    // Taking back the newer one leaves what they agreed to.
    [["approved", "withdrawn"], "approved"],
    [["superseded", "approved"], "approved"],
  ] satisfies [DesignVersionStatus[], string][])("%j is %s", (statuses, expected) => {
    expect(designStanding(versions(...statuses))).toBe(expected);
  });

  it("shows the version that decides it", () => {
    const at = (...statuses: DesignVersionStatus[]) =>
      designCurrent(versions(...statuses))?.versionNumber;
    expect(at()).toBeUndefined();
    expect(at("shared", "draft")).toBe(1);
    expect(at("approved", "draft")).toBe(2);
    expect(at("approved", "withdrawn")).toBe(1);
    expect(at("superseded", "withdrawn")).toBe(2);
  });

  it("does not depend on the order they are read in", () => {
    expect(designStanding(versions("approved", "rejected").toReversed())).toBe("in_progress");
  });

  it("stands nowhere the document has no way to", () => {
    const before = designStanding(versions("approved", "draft"));
    const after = designStanding(versions("approved", "shared"));
    expect(hasTransition("design_item", before, after)).toBe(true);
  });
});

describe("the version a family talks about", () => {
  const talked = (...statuses: DesignVersionStatus[]) =>
    designTalkedAbout(versions(...statuses))?.versionNumber;

  it("is the newest they can look at, whatever they said of it", () => {
    expect(talked("superseded", "shared")).toBe(2);
    expect(talked("approved")).toBe(1);
    expect(talked("superseded", "revision_requested", "draft")).toBe(2);
    expect(talked("superseded", "withdrawn")).toBe(1);
  });

  it("is none while they were shown none", () => {
    expect(talked("draft")).toBeUndefined();
    expect(talked("withdrawn")).toBeUndefined();
    expect(talked()).toBeUndefined();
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

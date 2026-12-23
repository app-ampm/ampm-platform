import type { VersionStatus } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { decide, type PolicyPrincipal } from "./engine";
import { canCloseInvitation, canReopenInvitation, invitationStanding } from "./invitations";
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

describe("where an invitation's versions put it (permission-matrix §7, D-338)", () => {
  it.each([
    [[], "draft"],
    [["draft"], "draft"],
    [["shared"], "review"],
    [["revision_requested"], "draft"],
    [["approved"], "approved"],
    [["approved", "draft"], "draft"],
  ] satisfies [VersionStatus[], string][])("%j is %s", (statuses, expected) => {
    expect(invitationStanding(versions(...statuses))).toBe(expected);
  });

  it("stands nowhere the document has no way to", () => {
    const steps = [
      [versions("draft"), versions("shared")],
      [versions("shared"), versions("approved")],
      [versions("shared"), versions("revision_requested")],
      [versions("approved"), versions("approved", "draft")],
      [versions("approved", "draft"), versions("approved")],
      [versions("approved", "shared"), versions("approved", "withdrawn")],
    ] as const;
    for (const [before, after] of steps) {
      const [from, to] = [invitationStanding(before), invitationStanding(after)];
      expect(hasTransition("invitation", from, to), `${from} to ${to}`).toBe(true);
    }
  });
});

describe("who works on the invitations (§5.10)", () => {
  const may = (role: StaffRole, action: "read" | "update" | "share" | "delete") =>
    decide(staff(role), `guests.invitations_versions.${action}`, { projectId: PROJECT }).allowed;

  it("shows a version to the family as the creative lead or the Project Manager", () => {
    expect((["CD", "PM", "SA"] as const).every((role) => may(role, "share"))).toBe(true);
    expect(may("RG", "share")).toBe(false);
  });

  it("lets the RSVP team put the words right, and only the Super Admin delete", () => {
    expect(may("RG", "update")).toBe(true);
    expect(may("SA", "delete")).toBe(true);
    expect((["CD", "PM", "RG"] as const).some((role) => may(role, "delete"))).toBe(false);
  });

  it("says nothing of them to the rest of the team", () => {
    for (const role of ["SM", "HT", "VC", "HL", "FA"] as const) {
      expect(may(role, "read"), role).toBe(false);
    }
  });

  it("puts one away, and brings it back, on their own weddings", () => {
    const open = { projectId: PROJECT, status: "review" } as const;
    const away = { projectId: PROJECT, status: "closed" } as const;
    for (const role of ["CD", "PM", "SA"] as const) {
      expect(canCloseInvitation(staff(role), open), role).toBe(true);
      expect(canReopenInvitation(staff(role), away), role).toBe(true);
    }
    expect(canCloseInvitation(staff("RG"), open)).toBe(false);
    expect(canCloseInvitation(staff("PM", ["p-2"]), open)).toBe(false);
    expect(canCloseInvitation(staff("PM"), away)).toBe(false);
    expect(canReopenInvitation(staff("PM"), { ...away, status: "approved" })).toBe(false);
  });
});

import { WEDDING_FILE_TYPES } from "@ampm/core";
import { describe, expect, it } from "vitest";

import type { PolicyPrincipal } from "./engine";
import { STAFF_ROLE_CODES, type StaffRole } from "./roles";
import { canWeddingFile, weddingFileTypesFor, type WeddingFileAction } from "./wedding-files";

const projectId = "p-1";

const staff = (role: StaffRole, projectIds: readonly string[] = [projectId]): PolicyPrincipal => ({
  type: "staff",
  userId: "s-1",
  roles: [role],
  projectIds,
});

/** Who of the team may do this with a file of this kind, on a wedding they are on. */
const who = (action: WeddingFileAction, type: (typeof WEDDING_FILE_TYPES)[number]) =>
  STAFF_ROLE_CODES.filter((role) => canWeddingFile(staff(role), action, { projectId, type }));

describe("a file kept with a wedding itself (permission-matrix §5.14, D-339)", () => {
  it("opens a plan for the whole team, the agreement and the guest list for those they concern", () => {
    expect(who("read", "floor_plan")).toEqual(STAFF_ROLE_CODES);
    expect(who("read", "contract")).toEqual(["SA", "SM", "PM", "FA"]);
    expect(who("read", "guest_list")).toEqual(["SA", "PM", "RG", "HL"]);
  });

  it("is shown to the family by whoever runs the wedding, and the agreement by Finance too", () => {
    expect(who("share", "floor_plan")).toEqual(["SA", "PM"]);
    expect(who("share", "guest_list")).toEqual(["SA", "PM"]);
    expect(who("share", "contract")).toEqual(["SA", "PM", "FA"]);
  });

  it("is taken off by the Super Admin and whoever runs the wedding", () => {
    expect(who("delete", "other")).toEqual(["SA", "PM"]);
  });

  it("stays shut on a wedding they are not on, for those who work on their own", () => {
    const at = { projectId, type: "floor_plan" } as const;
    expect(canWeddingFile(staff("CD", ["p-2"]), "read", at)).toBe(false);
    expect(canWeddingFile(staff("PM", ["p-2"]), "share", at)).toBe(false);
  });

  it("offers each person the kinds they may add, in one order", () => {
    expect(weddingFileTypesFor(staff("SA"), "create", projectId)).toEqual([...WEDDING_FILE_TYPES]);
    expect(weddingFileTypesFor(staff("CD"), "create", projectId)).toEqual([
      "schedule",
      "floor_plan",
      "menu",
      "reference",
      "other",
    ]);
  });
});

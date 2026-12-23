import type { VendorDecision } from "@ampm/core";
import { describe, expect, it } from "vitest";

import type { PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";
import { canDecideVendor, vendorDecisionsFrom } from "./vendor-options";

const PROJECT = "p-1";
const DECISIONS = ["interested", "shortlisted", "selected", "declined"] as const;

const staff = (role: StaffRole, projectIds: readonly string[] = [PROJECT]): PolicyPrincipal => ({
  type: "staff",
  userId: "s-1",
  roles: [role],
  projectIds,
});
const client = (projectIds: readonly string[]): PolicyPrincipal => ({
  type: "client",
  userId: "c-1",
  projectIds,
});

const may = (principal: PolicyPrincipal, projectId = PROJECT): VendorDecision[] =>
  DECISIONS.filter((decision) =>
    canDecideVendor(principal, { projectId, status: "option" }, decision),
  );

describe("what a family can still say of a vendor (permission-matrix §7, lines 443 and 444)", () => {
  it("takes a yes at once, and a no after shortlisting", () => {
    expect(vendorDecisionsFrom("option")).toEqual(DECISIONS);
    expect(vendorDecisionsFrom("shortlisted")).toEqual(["selected", "declined"]);
  });

  it.each(["selected", "contracted", "delivering", "completed", "cancelled", "declined"] as const)(
    "takes nothing once it is %s",
    (status) => {
      expect(vendorDecisionsFrom(status)).toEqual([]);
    },
  );
});

describe("who gives or writes down an answer (AC-08.4, P-9)", () => {
  it("lets a representative of the wedding say anything, and nobody of another", () => {
    expect(may(client([PROJECT]))).toEqual(DECISIONS);
    expect(may(client(["p-2"]))).toEqual([]);
    expect(may({ type: "demo", userId: "d-1", projectIds: [PROJECT] })).toEqual([]);
  });

  it("keeps the Vendor Coordinator from writing down a yes", () => {
    expect(may(staff("VC", []))).toEqual(["interested", "shortlisted", "declined"]);
  });

  it("lets the Project Manager do it on their own weddings, and the Super Admin on any", () => {
    expect(may(staff("PM"))).toEqual(DECISIONS);
    expect(may(staff("PM", ["p-2"]))).toEqual([]);
    expect(may(staff("SA", []))).toEqual(DECISIONS);
  });

  it.each(["SM", "HT", "CD", "RG", "HL", "FA"] as const)("lets %s write none", (role) => {
    expect(may(staff(role))).toEqual([]);
  });
});

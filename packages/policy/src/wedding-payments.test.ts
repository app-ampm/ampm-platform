import { describe, expect, it } from "vitest";

import { decide, type PolicyPrincipal } from "./engine";
import { STAFF_ROLE_CODES, type StaffRole } from "./roles";
import { canTransition } from "./transitions";
import {
  billReach,
  billsAcross,
  canMilestones,
  canPayOut,
  milestonesAcross,
} from "./wedding-payments";

const OWN = "p-ours";
const OTHER = "p-theirs";

const staff = (...roles: StaffRole[]): PolicyPrincipal => ({
  type: "staff",
  userId: "u-1",
  roles,
  projectIds: [OWN],
});
const FAMILY: PolicyPrincipal = { type: "client", userId: "u-2", projectIds: [OWN] };

describe("what a client pays for a wedding (permission-matrix §5.2, §5.7)", () => {
  it("is kept by Finance and the Super Admin, on any wedding", () => {
    for (const role of ["SA", "FA"] as const) {
      for (const action of ["create", "read", "update", "delete"] as const) {
        expect(canMilestones(staff(role), action, OTHER), `${role} ${action}`).toBe(true);
      }
    }
  });

  it("is read by Sales everywhere and by a Project Manager on their own, and changed by neither", () => {
    expect(canMilestones(staff("SM"), "read", OTHER)).toBe(true);
    expect(canMilestones(staff("PM"), "read", OWN)).toBe(true);
    expect(canMilestones(staff("PM"), "read", OTHER)).toBe(false);
    for (const role of ["SM", "PM"] as const) {
      expect(canMilestones(staff(role), "update", OWN), role).toBe(false);
    }
  });

  it("is nobody else's to read, a family's own answer being another", () => {
    for (const role of ["HT", "CD", "VC", "RG", "HL"] as const) {
      expect(canMilestones(staff(role), "read", OWN), role).toBe(false);
    }
    expect(canMilestones(FAMILY, "read", OWN)).toBe(false);
  });

  // One answer carries all three, so the three rows of the matrix must have the same readers.
  it("has the same readers as its invoices and what was paid on them", () => {
    for (const role of STAFF_ROLE_CODES) {
      for (const projectId of [OWN, OTHER]) {
        const reads = canMilestones(staff(role), "read", projectId);
        for (const key of ["budget.invoices_issued_client.read", "crm.payments_inbound.read"]) {
          expect(decide(staff(role), key, { projectId }).allowed, `${role} ${key}`).toBe(reads);
        }
      }
    }
  });
});

describe("what hotels and vendors ask AMPM for (permission-matrix §5.7)", () => {
  it("is read and changed on both sides by the Super Admin and Finance", () => {
    for (const role of ["SA", "FA"] as const) {
      for (const action of ["create", "read", "update"] as const) {
        expect(billReach(staff(role), action, OTHER), `${role} ${action}`).toEqual([
          "hotel",
          "vendor",
        ]);
      }
    }
  });

  it("lets the teams write their own side's down and change none", () => {
    expect(billReach(staff("HT"), "create", OTHER)).toEqual(["hotel"]);
    expect(billReach(staff("VC"), "create", OWN)).toEqual(["vendor"]);
    expect(billReach(staff("VC"), "create", OTHER)).toEqual([]);
    expect(billReach(staff("HT", "VC"), "update", OWN)).toEqual([]);
  });

  it("lets a Project Manager read their own wedding's, and Sales, the others and the family none", () => {
    expect(billReach(staff("PM"), "read", OWN)).toEqual(["hotel", "vendor"]);
    expect(billReach(staff("PM"), "read", OTHER)).toEqual([]);
    for (const role of ["SM", "CD", "RG", "HL"] as const) {
      expect(billReach(staff(role), "read", OWN), role).toEqual([]);
    }
    expect(billReach(FAMILY, "read", OWN)).toEqual([]);
  });

  it("is paid by Finance and the Super Admin alone", () => {
    expect(STAFF_ROLE_CODES.filter((role) => canPayOut(staff(role), OWN))).toEqual(["SA", "FA"]);
  });
});

describe("what a member of staff reads over every wedding at once", () => {
  it("is everything for Finance and the Super Admin", () => {
    for (const role of ["SA", "FA"] as const) {
      expect(milestonesAcross(staff(role)), role).toEqual({ everywhere: true, onTheirs: true });
      expect(billsAcross(staff(role)).everywhere, role).toEqual(["hotel", "vendor"]);
    }
  });

  it("is their own weddings' for a Project Manager, and one side of all of them for the hotel team", () => {
    expect(milestonesAcross(staff("PM"))).toEqual({ everywhere: false, onTheirs: true });
    expect(billsAcross(staff("PM"))).toEqual({ everywhere: [], onTheirs: ["hotel", "vendor"] });
    expect(billsAcross(staff("HT"))).toEqual({ everywhere: ["hotel"], onTheirs: ["hotel"] });
    expect(billsAcross(staff("VC"))).toEqual({ everywhere: [], onTheirs: ["vendor"] });
    expect(billsAcross(staff("HT", "PM"))).toEqual({
      everywhere: ["hotel"],
      onTheirs: ["hotel", "vendor"],
    });
  });

  it("is nothing for a family, and no bill for Sales", () => {
    expect(milestonesAcross(FAMILY)).toEqual({ everywhere: false, onTheirs: false });
    expect(billsAcross(FAMILY)).toEqual({ everywhere: [], onTheirs: [] });
    expect(milestonesAcross(staff("SM")).everywhere).toBe(true);
    expect(billsAcross(staff("SM"))).toEqual({ everywhere: [], onTheirs: [] });
  });
});

describe("who moves a milestone or an invoice (permission-matrix §7)", () => {
  const moves = (role: StaffRole, entity: string, from: string, to: string) =>
    canTransition(staff(role), entity, from, to, { projectId: OWN }) !== null;

  it("lets Finance send and cancel an invoice, and let a milestone go", () => {
    expect(moves("FA", "invoice", "draft", "issued")).toBe(true);
    expect(moves("FA", "invoice", "issued", "cancelled")).toBe(true);
    expect(moves("FA", "payment_milestone", "invoiced", "waived")).toBe(true);
    expect(moves("PM", "invoice", "draft", "issued")).toBe(false);
  });

  it("lets nobody call one paid by hand, or cancel one that money was paid on", () => {
    expect(moves("SA", "invoice", "issued", "paid")).toBe(false);
    expect(moves("SA", "payment_milestone", "invoiced", "paid")).toBe(false);
    expect(moves("SA", "invoice", "partially_paid", "cancelled")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { canMoveContract, contractReach, costEntryReach } from "./contracts";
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
const FAMILY: PolicyPrincipal = { type: "client", userId: "u-2", projectIds: [OWN] };
const EVERYBODY = ["client", "hotel", "vendor"];
const NONE = { all: false, sides: [] };

describe("whose contracts a member of staff reaches (permission-matrix §5.7)", () => {
  it("gives the Super Admin all of them, and Finance all but writing a supplier's", () => {
    for (const action of ["create", "read", "update"] as const) {
      expect(contractReach(staff("SA"), action, OTHER), action).toEqual(EVERYBODY);
    }
    expect(contractReach(staff("FA"), "read", OTHER)).toEqual(EVERYBODY);
    expect(contractReach(staff("FA"), "update", OTHER)).toEqual(EVERYBODY);
    expect(contractReach(staff("FA"), "create", OTHER)).toEqual(["client"]);
  });

  it("keeps the hotel and vendor teams to their own side, on any wedding", () => {
    for (const action of ["create", "read", "update"] as const) {
      expect(contractReach(staff("HT"), action, OTHER), action).toEqual(["hotel"]);
      expect(contractReach(staff("VC"), action, OTHER), action).toEqual(["vendor"]);
    }
    expect(contractReach(staff("HT", "VC"), "read", OTHER)).toEqual(["hotel", "vendor"]);
  });

  it("lets a Project Manager read all of their wedding's, and change the client's alone", () => {
    expect(contractReach(staff("PM"), "read", OWN)).toEqual(EVERYBODY);
    expect(contractReach(staff("PM"), "update", OWN)).toEqual(["client"]);
    expect(contractReach(staff("PM"), "create", OWN)).toEqual([]);
    expect(contractReach(staff("PM"), "read", OTHER)).toEqual([]);
  });

  it("lets Sales read what a client signed, and nobody else read any", () => {
    expect(contractReach(staff("SM"), "read", OTHER)).toEqual(["client"]);
    expect(contractReach(staff("SM"), "update", OTHER)).toEqual([]);
    for (const role of ["CD", "RG", "HL"] as const) {
      expect(contractReach(staff(role), "read", OWN), role).toEqual([]);
    }
    expect(contractReach(FAMILY, "read", OWN)).toEqual([]);
  });
});

describe("who moves a contract on (permission-matrix §7)", () => {
  const hotel = { projectId: OTHER, party: "hotel" } as const;

  it("is whoever may change it, along the moves there are", () => {
    for (const role of ["SA", "HT", "FA"] as const) {
      expect(canMoveContract(staff(role), hotel, "sent", "signed"), role).toBe(true);
    }
    for (const role of ["VC", "SM", "PM"] as const) {
      expect(canMoveContract(staff(role), hotel, "sent", "signed"), role).toBe(false);
    }
    expect(canMoveContract(staff("HT"), hotel, "signed", "sent")).toBe(false);
    expect(canMoveContract(staff("SA"), hotel, "terminated", "draft")).toBe(false);
  });

  it("gives a Project Manager the client's, on their own wedding", () => {
    const pm = staff("PM");
    expect(canMoveContract(pm, { projectId: OWN, party: "client" }, "draft", "sent")).toBe(true);
    expect(canMoveContract(pm, { projectId: OTHER, party: "client" }, "draft", "sent")).toBe(false);
    expect(canMoveContract(pm, { projectId: OWN, party: "hotel" }, "draft", "sent")).toBe(false);
  });
});

describe("whose costs a member of staff reaches", () => {
  it("is all of them for Finance and the Super Admin, who alone put one right", () => {
    for (const role of ["SA", "FA"] as const) {
      for (const action of ["create", "read", "update", "delete"] as const) {
        const reach = { all: true, sides: ["hotel", "vendor"] };
        expect(costEntryReach(staff(role), action, OTHER), `${role} ${action}`).toEqual(reach);
      }
    }
    for (const role of ["HT", "PM", "VC"] as const) {
      expect(costEntryReach(staff(role), "update", OWN), role).toEqual(NONE);
      expect(costEntryReach(staff(role), "delete", OWN), role).toEqual(NONE);
    }
  });

  it("goes through the line: the hotel and vendor teams write down their own side's", () => {
    expect(costEntryReach(staff("HT"), "create", OTHER)).toEqual({ all: false, sides: ["hotel"] });
    expect(costEntryReach(staff("VC"), "create", OWN)).toEqual({ all: false, sides: ["vendor"] });
    expect(costEntryReach(staff("VC"), "create", OTHER)).toEqual(NONE);
    expect(costEntryReach(staff("PM"), "create", OWN).all).toBe(true);
    expect(costEntryReach(staff("PM"), "create", OTHER)).toEqual(NONE);
    for (const role of ["SM", "CD", "RG", "HL"] as const) {
      expect(costEntryReach(staff(role), "read", OWN), role).toEqual(NONE);
    }
    expect(costEntryReach(FAMILY, "read", OWN)).toEqual(NONE);
  });
});

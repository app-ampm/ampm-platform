import { describe, expect, it } from "vitest";

import { decide, type PolicyPrincipal } from "./engine";
import {
  canGiveIdentity,
  IDENTITY_DOCUMENTS,
  identityGrants,
  identityWay,
  mayBeGivenIdentity,
} from "./identity-documents";
import { STAFF_ROLES, type StaffRole } from "./roles";

const HERE = "p-1";
const ELSEWHERE = "p-2";
const ROLES = Object.keys(STAFF_ROLES) as StaffRole[];

const staff = (roles: readonly StaffRole[], given: readonly string[] = []): PolicyPrincipal => ({
  type: "staff",
  userId: "s-1",
  roles,
  projectIds: [HERE, ELSEWHERE],
  explicitGrants: identityGrants(given),
});

const way = (principal: PolicyPrincipal, projectId = HERE, isCheckingIn = false) =>
  identityWay(principal, { projectId, isCheckingIn });

describe("who opens a guest's identity document (permission-matrix §5.10, P-5)", () => {
  it("is nobody by their role alone but the Super Admin", () => {
    const open = ROLES.filter((role) => way(staff([role])) !== null);
    expect(open).toEqual(["SA"]);
    expect(way(staff(["SA"]))).toBe("break_glass");
  });

  it("is one of the RSVP team on the wedding they were given it for, and no other", () => {
    const given = staff(["RG"], [HERE]);
    expect(way(given)).toBe("granted");
    expect(way(given, ELSEWHERE)).toBeNull();
    expect(way({ ...given, projectIds: [ELSEWHERE] })).toBeNull();
  });

  it("does nothing for somebody whose role opens none", () => {
    const others = ROLES.filter((role) => role !== "RG" && role !== "SA");
    for (const role of others) expect(way(staff([role], [HERE])), role).toBeNull();
    expect(ROLES.filter((role) => mayBeGivenIdentity([role]))).toEqual(["RG"]);
  });

  it("is Hospitality while the guest checks in, on a wedding of theirs", () => {
    const hospitality = staff(["HL"]);
    expect(way(hospitality)).toBeNull();
    expect(way(hospitality, HERE, true)).toBe("check_in");
    expect(way({ ...hospitality, projectIds: [] }, HERE, true)).toBeNull();
  });

  it("takes the way that asks for least", () => {
    expect(way(staff(["SA", "RG"], [HERE]))).toBe("granted");
    expect(way(staff(["SA", "HL"]), HERE, true)).toBe("check_in");
    expect(way(staff(["SA", "HL"]))).toBe("break_glass");
  });

  it("never opens one to a client, a guest or a demo", () => {
    for (const type of ["client", "guest", "demo"] as const) {
      const principal = { ...staff(["SA"], [HERE]), type };
      expect(way(principal, HERE, true), type).toBeNull();
    }
  });

  it("lets those who were given it add one too, and the Super Admin only read", () => {
    const adds = (principal: PolicyPrincipal) =>
      decide(principal, `${IDENTITY_DOCUMENTS}.create`, { projectId: HERE }).allowed;
    expect(adds(staff(["RG"], [HERE]))).toBe(true);
    expect(adds(staff(["RG"]))).toBe(false);
    expect(adds(staff(["SA"]))).toBe(false);
  });

  it("is given by the Super Admin alone", () => {
    expect(ROLES.filter((role) => canGiveIdentity(staff([role])))).toEqual(["SA"]);
  });
});

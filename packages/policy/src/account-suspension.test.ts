import { describe, expect, it } from "vitest";

import {
  canSuspendClientAccount,
  SUSPEND_CLIENT_ACCOUNT_GUARD,
  SUSPEND_CLIENT_ACCOUNT_ROLES,
} from "./account-suspension";
import { can } from "./engine";
import { STAFF_ROLES, type StaffRole } from "./roles";

const staff = (...roles: StaffRole[]) => ({ type: "staff" as const, roles });

describe("canSuspendClientAccount (D-215)", () => {
  it("lets the Super Admin and Finance suspend an account", () => {
    expect(SUSPEND_CLIENT_ACCOUNT_ROLES).toEqual(["SA", "FA"]);
    expect(canSuspendClientAccount(staff("SA"))).toBe(true);
    expect(canSuspendClientAccount(staff("FA"))).toBe(true);
    expect(canSuspendClientAccount(staff("PM", "FA"))).toBe(true);
  });

  it("refuses every other role, Sales included, and anyone who is not staff", () => {
    const others = (Object.keys(STAFF_ROLES) as StaffRole[]).filter(
      (role) => !SUSPEND_CLIENT_ACCOUNT_ROLES.includes(role),
    );
    expect(others).toContain("SM");
    for (const role of others) expect(canSuspendClientAccount(staff(role)), role).toBe(false);
    expect(canSuspendClientAccount({ type: "client" })).toBe(false);
    expect(canSuspendClientAccount({ type: "staff" })).toBe(false);
  });

  it("guards the routes with a grant both roles hold, which Sales passes but the service refuses", () => {
    const { key, fields } = SUSPEND_CLIENT_ACCOUNT_GUARD;
    const passes = (Object.keys(STAFF_ROLES) as StaffRole[]).filter((role) =>
      can(staff(role), key, { fields }),
    );
    expect(passes.sort()).toEqual(["FA", "SA", "SM"]);
    for (const role of SUSPEND_CLIENT_ACCOUNT_ROLES) expect(passes).toContain(role);
  });
});

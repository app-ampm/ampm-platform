import { describe, expect, it } from "vitest";

import { canTransition } from "./transitions";
import { STAFF_ROLES, type StaffRole } from "./roles";
import { can } from "./engine";
import { canExtendSubscription } from "./subscription-extension";
import { READ_SUBSCRIPTION_STATUS } from "./subscription-payments";

const staff = (role: StaffRole) => ({ type: "staff" as const, roles: [role] });

describe("canExtendSubscription (D-216)", () => {
  it("lets the Super Admin alone extend a subscription", () => {
    const allowed = (Object.keys(STAFF_ROLES) as StaffRole[]).filter((role) =>
      canExtendSubscription(staff(role)),
    );
    expect(allowed).toEqual(["SA"]);
    expect(canExtendSubscription({ type: "client" })).toBe(false);
  });

  it("finds §7's expiring → active move for the Super Admin (line 402)", () => {
    expect(canTransition(staff("SA"), "subscription", "expiring", "active")).not.toBeNull();
    expect(canTransition(staff("SM"), "subscription", "expiring", "active")).toBeNull();
  });

  it("opens the subscription reads to Finance through its status grant (TW-14)", () => {
    const { key, fields } = READ_SUBSCRIPTION_STATUS;
    const readers = (Object.keys(STAFF_ROLES) as StaffRole[]).filter((role) =>
      can({ type: "staff", roles: [role], projectIds: [] }, key, { fields }),
    );
    expect(readers.sort()).toEqual(["FA", "HT", "SA", "SM"]);
  });
});

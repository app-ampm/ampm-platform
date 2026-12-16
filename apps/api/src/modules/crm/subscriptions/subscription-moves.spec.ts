import type { Entitlements, StaffRole } from "@ampm/policy";
import { describe, expect, it } from "vitest";

import type { Principal } from "../../../policy/principal.types.js";
import { assertSubscriptionMove } from "./subscription-moves.js";

const SYSTEM: Principal = { type: "system", name: "subscription-expiry" };

function staff(...roles: StaffRole[]): Principal {
  return {
    type: "staff",
    userId: "user-1",
    name: "Staff",
    email: null,
    phone: null,
    status: "active",
    lastLoginAt: null,
    memberships: [],
    roles,
  };
}

const CLIENT: Principal = {
  type: "client",
  userId: "user-2",
  name: "Client",
  email: null,
  phone: null,
  status: "active",
  lastLoginAt: null,
  memberships: [],
  entitlements: {} as unknown as Entitlements,
};

describe("assertSubscriptionMove (permission-matrix §7, D-202)", () => {
  it("lets the System activate on a captured payment and run the term's end", () => {
    expect(() => assertSubscriptionMove(SYSTEM, "pending_payment", "active")).not.toThrow();
    expect(() => assertSubscriptionMove(SYSTEM, "active", "expiring")).not.toThrow();
    expect(() => assertSubscriptionMove(SYSTEM, "expiring", "expired")).not.toThrow();
  });

  it("lets FA, SM and SA activate by recording a manual payment (D-125)", () => {
    for (const role of ["FA", "SM", "SA"] as const) {
      expect(() => assertSubscriptionMove(staff(role), "pending_payment", "active")).not.toThrow();
    }
  });

  it("refuses every other staff role, a client and a missing principal", () => {
    for (const role of ["HT", "PM", "CD", "VC", "RG", "HL"] as const) {
      expect(() => assertSubscriptionMove(staff(role), "pending_payment", "active")).toThrow(
        /cannot move/,
      );
    }
    expect(() => assertSubscriptionMove(CLIENT, "pending_payment", "active")).toThrow();
    expect(() => assertSubscriptionMove(null, "pending_payment", "active")).toThrow();
  });

  it("refuses the moves §7 does not list, whoever asks", () => {
    expect(() => assertSubscriptionMove(SYSTEM, "active", "expired")).toThrow();
    expect(() => assertSubscriptionMove(SYSTEM, "expired", "active")).toThrow();
    expect(() => assertSubscriptionMove(staff("SA"), "active", "expiring")).toThrow();
    expect(() => assertSubscriptionMove(staff("FA"), "cancelled", "active")).toThrow();
  });
});

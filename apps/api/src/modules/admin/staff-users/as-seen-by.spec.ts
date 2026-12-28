import type { StaffUserView } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { staffPrincipal } from "../../../policy/testing/staff-principal.js";
import { asSeenBy } from "./as-seen-by.js";

const USER: StaffUserView = {
  id: "018f0000-0000-7000-8000-0000000005a1",
  name: "Dev Staff",
  email: "dev@example.com",
  phone: "+919900000000",
  status: "active",
  mfaEnabled: false,
  lastLoginAt: "2026-10-28T10:00:00.000Z",
  roles: ["finance"],
  roleNames: ["Finance"],
  createdAt: "2026-10-01T10:00:00.000Z",
  inviteFailed: false,
};

describe("asSeenBy", () => {
  it("gives the Super Admin the whole of it", () => {
    expect(asSeenBy(staffPrincipal(["SA"]), USER)).toEqual(USER);
  });

  it("gives a colleague how to reach them, and nothing of how or when they sign in", () => {
    for (const role of ["SM", "HT", "PM", "CD", "VC", "RG", "HL", "FA"] as const) {
      const seen = asSeenBy(staffPrincipal([role]), USER);
      expect(seen).toMatchObject({ name: USER.name, email: USER.email, phone: USER.phone });
      expect(Object.keys(seen)).not.toContain("mfaEnabled");
      expect(Object.keys(seen)).not.toContain("lastLoginAt");
    }
  });
});

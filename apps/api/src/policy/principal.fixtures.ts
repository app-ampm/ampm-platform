import type { PrincipalRecord } from "./principal.repository.js";

/** Who a token says is asking. */
export const identity = (subject: string) => ({
  subject,
  provider: "local" as const,
  tokenId: "jti-test",
  expiresAt: new Date("2026-11-30T00:00:00.000Z"),
  email: null,
  phone: null,
  browserMark: null,
});

/** Somebody on AMPM's staff, as the database has them; `overrides` says what a test is about. */
export const record = (overrides: Partial<PrincipalRecord>): PrincipalRecord => ({
  id: "0192f3a0-7d3e-7b1a-9c2f-000000000001",
  userType: "staff",
  name: "Asha",
  email: "admin@example.com",
  phone: null,
  status: "active",
  lastLoginAt: null,
  welcomedAt: null,
  roles: [{ roleKey: "super_admin", roleId: "r-sa", name: "Super Admin", isSystem: true }],
  memberships: [],
  ...overrides,
});

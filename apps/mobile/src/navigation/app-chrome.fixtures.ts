import type { MeResponse, PrincipalType, StaffRoleCode } from "@ampm/core";

/* Who is signed in, for the chrome's tests. Synthetic people only (security.md); never bundled. */

function me(type: PrincipalType, roles: StaffRoleCode[], name: string): MeResponse {
  return {
    principal: {
      type,
      userId: "018f0000-0000-7000-8000-00000000cafe",
      name,
      email: null,
      phone: null,
      status: "active",
      lastLoginAt: null,
    },
    roles,
    customRoles: [],
    customCapabilities: [],
    memberships: [],
    entitlements: {
      modules: [],
      readOnlyModules: [],
      hotelReach: [],
      financeReach: [],
      requestTypes: { wedding: [], account: [] },
    },
    isDemo: false,
  };
}

export const SALES = me("staff", ["SM"], "Sameer Sales");
export const CLIENT = me("client", [], "Rhea Client");
export const DEMO = me("demo", [], "Dev Demo");

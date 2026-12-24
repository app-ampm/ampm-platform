import type { EntitlementModule, MeResponse, PrincipalType, StaffRoleCode } from "@ampm/core";

/* Who is signed in, for the chrome's tests. Synthetic people only (security.md); never bundled. */

function me(
  type: PrincipalType,
  roles: StaffRoleCode[],
  name: string,
  modules: EntitlementModule[] = [],
): MeResponse {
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
      modules,
      readOnlyModules: [],
      hotelReach: [],
      financeReach: [],
      requestTypes: { wedding: [], account: [] },
    },
    isDemo: false,
  };
}

export const ADMIN = me("staff", ["SA"], "Asha Admin");
export const SALES = me("staff", ["SM"], "Sameer Sales");
/** Whose plan holds hotel discovery, the saved hotels and the enquiries. */
export const CLIENT = me("client", [], "Rhea Client", [
  "hotel_discovery",
  "saved_hotels",
  "hotel_assistance",
]);
/** Whose wedding AMPM is planning. */
export const FAMILY: MeResponse = {
  ...me("client", [], "Rhea Client", ["hotel_discovery", "hotel_assistance", "wedding_workspace"]),
  features: ["weddings"],
};
export const DEMO = me("demo", [], "Dev Demo");

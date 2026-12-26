import type { MeResponse } from "@ampm/core";

/*
 * Test data for More and the account page: `/me` for the people who open them. Synthetic (security.md).
 */

const NO_ENTITLEMENTS: MeResponse["entitlements"] = {
  modules: [],
  readOnlyModules: [],
  hotelReach: [],
  financeReach: [],
  requestTypes: { wedding: [], account: [] },
};

/** A member of the Sales team who works on one wedding. */
export const STAFF: MeResponse = {
  principal: {
    type: "staff",
    userId: "018f0000-0000-7000-8000-00000000cafe",
    name: "Sameer Sales",
    email: "sales@example.com",
    phone: null,
    status: "active",
    lastLoginAt: null,
  },
  roles: ["SM"],
  customRoles: [],
  customCapabilities: [],
  memberships: [
    {
      projectId: "018f0000-0000-7000-8000-0000000000a1",
      projectRole: "project_lead",
      clientSide: null,
      canViewFinance: false,
      canApprove: false,
      canReadIdentity: false,
    },
  ],
  entitlements: NO_ENTITLEMENTS,
  isDemo: false,
};

/** Creative: no leads or enquiries, but the Tasks area (the field notes read as incidents). */
export const CREATIVE: MeResponse = { ...STAFF, roles: ["CD"] };

/** A client on the bride's side, with hotel search and AMPM's help on their plan. */
export const CLIENT: MeResponse = {
  ...STAFF,
  principal: {
    ...STAFF.principal,
    type: "client",
    userId: "018f0000-0000-7000-8000-0000000000c1",
    name: "Ananya Sharma",
    email: "ananya@example.com",
    phone: "+91 98765 43210",
  },
  roles: [],
  memberships: [
    {
      projectId: "018f0000-0000-7000-8000-0000000000a1",
      projectRole: "client_representative",
      clientSide: "bride",
      canViewFinance: false,
      canApprove: true,
      canReadIdentity: false,
    },
  ],
  entitlements: {
    ...NO_ENTITLEMENTS,
    modules: ["hotel_discovery", "saved_hotels", "hotel_assistance"],
    readOnlyModules: ["saved_hotels"],
    hotelReach: ["all_hotels"],
  },
};

/** Someone trying AMPM out: no email on the account, no wedding, and the demo hotels only. */
export const DEMO: MeResponse = {
  ...CLIENT,
  principal: { ...CLIENT.principal, type: "demo", name: "Priya Prospect", email: null },
  memberships: [],
  entitlements: {
    ...NO_ENTITLEMENTS,
    modules: ["hotel_discovery", "saved_hotels", "hotel_assistance"],
    hotelReach: ["demo_hotels"],
  },
  isDemo: true,
};

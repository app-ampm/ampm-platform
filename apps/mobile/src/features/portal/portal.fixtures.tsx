import type { ReactNode } from "react";

import type {
  MeResponse,
  PlanPublicView,
  PortalPlan,
  SubscriptionClientView,
  WeddingDetailsView,
} from "@ampm/core";

import { failure, jsonResponse, renderWithApi } from "../../test/api";
import { PortalScreen } from "./portal-screen";

export { failure, jsonResponse } from "../../test/api";

/** The client's confirmed wedding details (D-218): the default, so the plans show. */
export const WEDDING: WeddingDetailsView = {
  brideName: "Ananya",
  groomName: "Rohan",
  preferredLocations: "Udaipur",
  tentativeDateFrom: "2027-02-12",
  tentativeDateTo: "2027-02-14",
  contactPreference: "whatsapp",
  confirmedAt: "2026-12-01T12:00:00.000Z",
};

/** The client's plan before any payment, and terms to build the others from (D-217). */
export const NO_PLAN: PortalPlan = { current: null, next: null, renewable: false };
export const TERM: SubscriptionClientView = {
  id: "0190f3a0-0000-7000-8000-0000000000c1",
  planName: "Hotel Discovery",
  status: "active",
  startsAt: "2026-01-10T12:00:00.000Z",
  endsAt: "2027-01-10T12:00:00.000Z",
};
export const RENEWAL: SubscriptionClientView = {
  ...TERM,
  id: "0190f3a0-0000-7000-8000-0000000000c2",
  startsAt: "2027-01-10T12:00:00.000Z",
  endsAt: "2028-01-10T12:00:00.000Z",
};

/** A month that is over, with nothing bought after it. */
export const ENDED_PLAN: PortalPlan = {
  current: {
    ...TERM,
    status: "expired",
    startsAt: "2026-11-06T09:00:00.000Z",
    endsAt: "2026-12-06T09:00:00.000Z",
  },
  next: null,
  renewable: true,
};

/*
 * Test fixtures for the portal screen tests: synthetic principals and the seeded discovery plan, a
 * fetch that answers by method and path, and the portal rendered under the API (src/test/api).
 */

const NO_ENTITLEMENTS: MeResponse["entitlements"] = {
  modules: [],
  readOnlyModules: [],
  hotelReach: [],
  financeReach: [],
  requestTypes: { wedding: [], account: [] },
};

/** A signed-in client before any purchase: hotel discovery is locked. */
export const ME_LOCKED: MeResponse = {
  principal: {
    type: "client",
    userId: "018f0000-0000-7000-8000-0000000000c1",
    name: "Ananya Sharma",
    email: "ananya@example.com",
    phone: null,
    status: "active",
    lastLoginAt: null,
  },
  roles: [],
  customRoles: [],
  customCapabilities: [],
  memberships: [],
  entitlements: NO_ENTITLEMENTS,
  isDemo: false,
};

/** The same client once the discovery subscription is active: every hotel, plus hotel assistance. */
export const ME_SUBSCRIBER: MeResponse = {
  ...ME_LOCKED,
  entitlements: {
    ...NO_ENTITLEMENTS,
    modules: ["hotel_discovery", "saved_hotels", "hotel_assistance"],
    hotelReach: ["all_hotels"],
  },
};

/** The same client once that plan has ended (permission-matrix §3): what was theirs is left to read. */
export const ME_ENDED: MeResponse = {
  ...ME_LOCKED,
  entitlements: {
    ...NO_ENTITLEMENTS,
    modules: ["saved_hotels", "hotel_assistance", "client_finance", "support"],
    readOnlyModules: ["saved_hotels", "hotel_assistance", "client_finance"],
    financeReach: ["own_invoices"],
  },
};

/** A demo principal: hotel discovery over the demo set only, so the page stays on activation. */
export const ME_DEMO: MeResponse = {
  ...ME_LOCKED,
  principal: { ...ME_LOCKED.principal, type: "demo", name: "Priya Prospect" },
  entitlements: { ...NO_ENTITLEMENTS, modules: ["hotel_discovery"], hotelReach: ["demo_hotels"] },
  isDemo: true,
};

/** The seeded v1 plan: Hotel Discovery, Rs 50,000 one-time for 30 days. */
export const PLAN: PlanPublicView = {
  id: "018f0000-0000-7000-8000-0000000000a1",
  planKey: "discovery",
  name: "Hotel Discovery",
  planType: "hotel_discovery",
  billingType: "one_time",
  price: { minor: 5_000_000, currency: "INR" },
  termDays: 30,
  trialDays: null,
  termsVersion: "2026-11",
  modules: [
    { moduleKey: "hotel_discovery", accessLevel: "full" },
    { moduleKey: "hotel_assistance", accessLevel: "full" },
  ],
};

export const SUBSCRIPTION_ID = "018f0000-0000-7000-8000-0000000000b2";

/** Answers one request: a response, or a rejection for a network failure. */
/** Answers one address; what was sent is there for a test that reads it. */
export type Handler = (init?: RequestInit) => Response | Promise<Response>;

function pathOf(input: string | URL | Request): string {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  return new URL(url).pathname;
}

/** A fetch that routes `"METHOD /path"` to its handler and answers anything else with a 404. */
export function apiFetch(handlers: Readonly<Record<string, Handler>>): typeof fetch {
  return async (input, init) => {
    const handler = handlers[`${init?.method ?? "GET"} ${pathOf(input)}`];
    return handler ? handler(init) : failure("not_found", 404);
  };
}

/** Never answers: the request stays pending. */
export const pending: Handler = () => new Promise<Response>(() => {});

/** The client's own data: `/me`, the plan catalogue, and the home's empty shortlist + destinations (B16). */
export function portalApi(me: MeResponse, extra: Readonly<Record<string, Handler>> = {}) {
  return apiFetch({
    "GET /me": () => jsonResponse({ data: me }),
    "GET /crm/plans": () => jsonResponse({ data: { items: [PLAN] } }),
    "GET /hotels/saved": () => jsonResponse({ data: { items: [], nextCursor: null } }),
    "GET /hotels/destinations": () => jsonResponse({ data: { items: [] } }),
    "GET /crm/portal/plan": () => jsonResponse({ data: NO_PLAN }),
    "GET /crm/portal/wedding": () => jsonResponse({ data: WEDDING }),
    "GET /crm/portal/payments": () => jsonResponse({ data: { items: [] } }),
    "GET /crm/portal/service-agreements": () =>
      jsonResponse({ data: { items: [], nextCursor: null } }),
    ...extra,
  });
}

/** Renders the portal under the app's providers, with the fake API and the tab bar given. */
export async function renderPortal(fetchImpl: typeof fetch, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<PortalScreen tabBar={tabBar} />, fetchImpl);
}

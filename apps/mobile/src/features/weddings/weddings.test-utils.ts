import type {
  MeResponse,
  WeddingClientRecords,
  WeddingAccountSetup,
  WeddingProjectCounts,
  WeddingProjectStaffView,
  WeddingProjectSummary,
} from "@ampm/core";

import { ok, routedFetch, type FetchFn, type Route } from "../../test/api";
import { staffMeFixture } from "../accounts/accounts.test-utils";

export { failure, ok, renderWithApi } from "../../test/api";

/*
 * Test helpers for the weddings screens: weddings, a client with records of their own, and an API that
 * answers for them by path and keeps what was sent. Tests only.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000000e${suffix}`;

export const WEDDING_ID = id("0001");
export const OTHER_WEDDING_ID = id("0002");
export const NEW_WEDDING_ID = id("0003");
export const CLIENT_ID = id("0011");
export const PRIYA_ID = id("0021");
export const JAIPUR_ID = id("0031");
export const HOTEL_ID = id("0041");
export const SAVED_ID = id("0051");
export const ENQUIRY_ID = id("0061");
export const AGREEMENT_ID = id("0071");

/** The day the screens read: the wedding below is 98 days off. */
export const TODAY = "2026-11-06T06:30:00.000Z";

const PRIYA = { id: PRIYA_ID, name: "Priya Manager" };

export function weddingSummaryFixture(
  overrides: Partial<WeddingProjectSummary> = {},
): WeddingProjectSummary {
  return {
    id: WEDDING_ID,
    code: "AMPM-2026-001",
    name: "Ananya & Kabir",
    status: "planning",
    account: { id: CLIENT_ID, name: "The Sharma wedding" },
    dateFrom: "2027-02-12",
    dateTo: "2027-02-14",
    datesTentative: false,
    destination: { id: JAIPUR_ID, name: "Jaipur" },
    projectLead: PRIYA,
    changesToLookAt: 0,
    ...overrides,
  };
}

export function weddingFixture(
  overrides: Partial<WeddingProjectStaffView> = {},
): WeddingProjectStaffView {
  return {
    ...weddingSummaryFixture(),
    primaryHotel: { id: HOTEL_ID, name: "Raj Niwas Palace" },
    guestEstimate: 350,
    guestEstimateConfirmed: false,
    timezone: "Asia/Kolkata",
    currency: "INR",
    primaryServiceAgreementId: null,
    internalNotes: null,
    hold: null,
    createdAt: "2026-11-01T06:30:00.000Z",
    updatedAt: "2026-11-01T06:30:00.000Z",
    ...overrides,
  };
}

/** The client, with one record of each kind on no wedding yet. */
export function setupFixture(overrides: Partial<WeddingAccountSetup> = {}): WeddingAccountSetup {
  return {
    account: { id: CLIENT_ID, name: "The Sharma wedding" },
    tentativeDateFrom: "2027-02-12",
    tentativeDateTo: "2027-02-14",
    savedHotels: [
      {
        id: SAVED_ID,
        hotel: { id: HOTEL_ID, name: "Raj Niwas Palace" },
        destinationName: "Jaipur",
      },
    ],
    enquiries: [
      {
        id: ENQUIRY_ID,
        hotel: { id: HOTEL_ID, name: "Raj Niwas Palace" },
        status: "awaiting_hotel",
        dateFrom: "2027-02-12",
        dateTo: "2027-02-14",
      },
    ],
    serviceAgreements: [{ id: AGREEMENT_ID, serviceName: "Wedding planning", status: "active" }],
    ...overrides,
  };
}

/** Nothing the client has with AMPM is waiting for a wedding. */
export const NO_RECORDS: WeddingClientRecords = {
  savedHotels: [],
  enquiries: [],
  serviceAgreements: [],
};

export const COUNTS: WeddingProjectCounts = { comingUp: 1, mine: 0, closing: 0, finished: 0 };

/** A staff `/me` while weddings are switched on, unless `features` says otherwise. */
export function weddingsMe(
  roles: MeResponse["roles"],
  overrides: Partial<MeResponse> = {},
): MeResponse {
  return { ...staffMeFixture(roles), features: ["weddings"], ...overrides };
}

/** Priya's own `/me`: a Project Manager, who sees only the weddings they are on. */
export const priyasMe = (): MeResponse => {
  const me = weddingsMe(["PM"]);
  return { ...me, principal: { ...me.principal, userId: PRIYA_ID, name: PRIYA.name } };
};

export interface Sent {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly body: unknown;
}

export interface WeddingsApi {
  readonly fetch: FetchFn;
  /** Every request so far, the latest last. */
  readonly sent: readonly Sent[];
}

const LIST = "/projects-admin/weddings";

/** The API for the weddings screens; `routes` replaces or adds a path's answer. */
export function weddingsApi(
  me: MeResponse,
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const sent: Sent[] = [];
  const answer = routedFetch({
    "/me": () => ok(me),
    [LIST]: (init) =>
      init?.method === "POST"
        ? ok({
            projectId: NEW_WEDDING_ID,
            code: "AMPM-2026-009",
            linked: { savedHotels: 1, enquiries: 1, serviceAgreements: 1, bookingMilestones: 5 },
          })
        : ok({ items: [weddingSummaryFixture()], nextCursor: null }),
    [`${LIST}/counts`]: () => ok(COUNTS),
    [`${LIST}/${WEDDING_ID}`]: () => ok(weddingFixture()),
    [`${LIST}/${WEDDING_ID}/changes`]: () => ok({ items: [] }),
    [`${LIST}/${WEDDING_ID}/phone-clashes`]: () => ok({ clashes: [] }),
    [`${LIST}/${WEDDING_ID}/records`]: () => ok(NO_RECORDS),
    [`${LIST}/${WEDDING_ID}/late`]: () => ok({ tasks: null, payments: null, vendors: null }),
    [`${LIST}/setup/leads`]: () =>
      ok({ items: [{ id: me.principal.userId, name: me.principal.name }, PRIYA] }),
    [`${LIST}/setup/accounts`]: () =>
      ok({ items: [{ id: CLIENT_ID, name: "The Sharma wedding" }] }),
    [`${LIST}/setup/accounts/${CLIENT_ID}`]: () => ok(setupFixture()),
    "/hotels-admin/destinations": () => ok({ items: [] }),
    "/hotels-admin/hotels": () => ok({ items: [], nextCursor: null }),
    "/consultancy-admin/enquiries": () => ok({ items: [], nextCursor: null }),
    ...routes,
  });
  return {
    sent,
    fetch: (input, init) => {
      const { pathname, searchParams } = new URL(String(input));
      const given = init?.body;
      const body: unknown = typeof given === "string" ? JSON.parse(given) : given;
      sent.push({ method: init?.method ?? "GET", path: pathname, query: searchParams, body });
      return answer(input, init);
    },
  };
}

/** What was written, in order: the POSTs and PATCHes alone. */
export const written = ({ sent }: WeddingsApi): readonly Sent[] =>
  sent.filter(({ method }) => method !== "GET");

import type {
  LeadActivityView,
  LeadConvertResponse,
  LeadDemoView,
  LeadFunnelView,
  LeadView,
  MeResponse,
} from "@ampm/core";

import { ok, routedFetch, type FetchFn, type Route } from "../../test/api";

export { failure, ok, renderWithApi, routedFetch, type FetchFn } from "../../test/api";

/*
 * Test helpers for the Sales screens: a lead in the exact shape `GET /crm/leads/:id` returns and a
 * fetch that answers by path; the render under the API and the envelopes are the app's (src/test/api).
 * Imported by tests only.
 */

export const LEAD_ID = "018f0000-0000-7000-8000-0000000001ad";
export const SECOND_LEAD_ID = "018f0000-0000-7000-8000-0000000001ae";
export const ACCOUNT_ID = "018f0000-0000-7000-8000-0000000002ac";
export const STAFF_USER_ID = "018f0000-0000-7000-8000-00000000cafe";
const RECEIVED_AT = "2026-11-01T16:18:00Z";

/** The signed-in staff principal (`/me`); defaults to a Sales rep whose id owns leads assigned "to me". */
export function staffMeFixture(roles: MeResponse["roles"] = ["SM"]): MeResponse {
  return {
    principal: {
      type: "staff",
      userId: STAFF_USER_ID,
      name: "Sameer Sales",
      email: "sales@example.com",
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

/** A lead funnel report: counts by stage and by source (TW-83). */
export function leadFunnelViewFixture(overrides: Partial<LeadFunnelView> = {}): LeadFunnelView {
  return {
    total: 12,
    byStatus: [
      { status: "new", count: 6 },
      { status: "contacted", count: 3 },
      { status: "converted", count: 2 },
      { status: "closed", count: 1 },
    ],
    bySource: [
      { sourceKey: "instagram", name: "Instagram", count: 7 },
      { sourceKey: "referral", name: "Referral", count: 5 },
    ],
    ...overrides,
  };
}

/** A website lead asking for a demo: no owner yet, dates, destination and guests given. */
export function leadFixture(overrides: Partial<LeadView> = {}): LeadView {
  return {
    id: LEAD_ID,
    status: "new",
    name: "Rohit Malhotra",
    email: "rohit@example.com",
    phone: "+919911023344",
    contactPreference: null,
    tentativeDateFrom: "2027-12-12",
    tentativeDateTo: "2027-12-14",
    destinationId: null,
    destinationText: "Udaipur or Goa",
    guestEstimate: 250,
    requirements: "Lakeside venue for three functions.",
    source: { sourceKey: "instagram", name: "Instagram" },
    consentMarketing: false,
    consentAt: RECEIVED_AT,
    consentNoticeVersion: "2026-10",
    requestedDemo: true,
    contactConfirmedAt: null,
    contactConfirmedBy: null,
    ownerUserId: null,
    ownerName: null,
    convertedAccountId: null,
    convertedAt: null,
    closedReason: null,
    duplicateOfLeadId: null,
    nextFollowUpAt: null,
    createdAt: RECEIVED_AT,
    updatedAt: RECEIVED_AT,
    ...overrides,
  };
}

/** A demo-requesting new lead flagged as a duplicate, and a converted one owned by Sana. */
export function pipelineFixture(): LeadView[] {
  return [
    leadFixture({
      duplicateOfLeadId: "018f0000-0000-7000-8000-0000000001ff",
      createdAt: new Date().toISOString(),
    }),
    leadFixture({
      id: SECOND_LEAD_ID,
      name: "Ananya Sharma",
      email: null,
      phone: "+919800000000",
      status: "converted",
      requestedDemo: false,
      ownerName: "Sana Verma",
      ownerUserId: STAFF_USER_ID,
    }),
  ];
}

/** Answers the leads list with these, and more waiting when a cursor is given. */
export const leadsFetch = (items: LeadView[], nextCursor: string | null = null): FetchFn =>
  routedFetch({ "/crm/leads": () => ok({ items, nextCursor }) });

export const THIRD_LEAD_ID = "018f0000-0000-7000-8000-0000000003c3";

/** The pipeline plus one lead closed as lost. */
export const pipelineWithClosed = (): LeadView[] => [
  ...pipelineFixture(),
  leadFixture({ id: THIRD_LEAD_ID, name: "Priya Nair", status: "closed", requestedDemo: false }),
];

/** One logged activity on the lead's timeline. */
export function activityFixture(overrides: Partial<LeadActivityView> = {}): LeadActivityView {
  return {
    id: "018f0000-0000-7000-8000-0000000003ac",
    leadId: LEAD_ID,
    activityType: "call",
    occurredAt: RECEIVED_AT,
    userId: STAFF_USER_ID,
    summary: "Wedding in December 2027, about 250 guests.",
    questionnaireJson: null,
    nextFollowUpAt: null,
    createdAt: RECEIVED_AT,
    ...overrides,
  };
}

export const CONVERTED_AT = "2026-11-03T10:00:00Z";

/** A lead's demo as `GET /crm/leads/:id/demo` reports it: live by default (D-205). */
export function leadDemoFixture(overrides: Partial<LeadDemoView> = {}): LeadDemoView {
  return {
    accountId: "018f0000-0000-7000-8000-0000000004ac",
    userId: "018f0000-0000-7000-8000-0000000005ac",
    phone: "+919911023344",
    email: "rohit@example.com",
    isSelfOpened: false,
    status: "active",
    changedAt: "2026-12-16T10:00:00Z",
    lastSignInAt: null,
    ...overrides,
  };
}

/**
 * What `POST /crm/leads/:id/convert` returns: the account, its primary contact, the invite flag, and
 * whether a live demo carried over instead (D-208).
 */
export function convertResultFixture(
  inviteQueued: boolean,
  demoCarriedOver = false,
): LeadConvertResponse {
  const account = {
    id: ACCOUNT_ID,
    name: "Rohit Malhotra",
    coupleNames: null,
    brideName: null,
    brideFatherName: null,
    groomName: null,
    groomFatherName: null,
    preferredLocations: null,
    status: "prospect" as const,
    isDemo: false,
    leadId: LEAD_ID,
    primaryContactUserId: null,
    internalNotes: null,
    suspendedAt: null,
    suspendReason: null,
    createdAt: CONVERTED_AT,
    updatedAt: CONVERTED_AT,
  };
  const primaryContact = {
    id: "018f0000-0000-7000-8000-0000000002cc",
    accountId: ACCOUNT_ID,
    name: "Rohit Malhotra",
    relation: "self",
    phone: null,
    email: "rohit@example.com",
    isDecisionMaker: true,
    userId: null,
    createdAt: CONVERTED_AT,
  };
  return { account, primaryContact, inviteQueued, demoCarriedOver };
}

/** The paths a lead's detail reads: the lead, its (empty) timeline and `/me`; `routes` add or override. */
export function leadDetailFetch(
  lead: LeadView,
  routes: Readonly<Record<string, Route>> = {},
): FetchFn {
  const leadPath = `/crm/leads/${lead.id}`;
  return routedFetch({
    [leadPath]: () => ok(lead),
    [`${leadPath}/activities`]: () => ok({ items: [] }),
    "/me": () => ok(staffMeFixture()),
    ...routes,
  });
}

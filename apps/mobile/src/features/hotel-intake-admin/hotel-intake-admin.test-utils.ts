import type { HotelIntakeContributor, HotelIntakeRetentionCandidate } from "@ampm/core";

export { failure, ok, renderWithApi, routedFetch, type FetchFn } from "../../test/api";

/*
 * Fixtures for the Super Admin's hotel form tools (Slice 14d): a contributor and a retention candidate in
 * the shapes the API returns. Synthetic data only; imported by tests only.
 */

export const CONTRIBUTOR_ID = "0192f1a0-0000-7000-8000-0000000d0001";
export const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000d0002";
export const SECOND_REQUEST_ID = "0192f1a0-0000-7000-8000-0000000d0003";

export function contributorFixture(
  overrides: Partial<HotelIntakeContributor> = {},
): HotelIntakeContributor {
  return {
    id: CONTRIBUTOR_ID,
    requestId: REQUEST_ID,
    reference: "HIR-0042",
    hotelName: "Hotel Lake View",
    requestStatus: "submitted",
    isTest: false,
    fullName: "Asha Rao",
    designation: "Front office manager",
    phone: "+919876543210",
    codeEnteredAt: "2026-11-02T08:30:00.000Z",
    lastSeenAt: "2026-11-03T09:00:00.000Z",
    removalRequestedAt: null,
    removedAt: null,
    maskedAt: null,
    ...overrides,
  };
}

export function candidateFixture(
  overrides: Partial<HotelIntakeRetentionCandidate> = {},
): HotelIntakeRetentionCandidate {
  return {
    category: "traces",
    requestId: REQUEST_ID,
    reference: "HIR-0042",
    hotelName: "Hotel Lake View",
    status: "merged",
    since: "2025-10-01T00:00:00.000Z",
    people: 0,
    files: 0,
    traces: 3,
    ...overrides,
  };
}

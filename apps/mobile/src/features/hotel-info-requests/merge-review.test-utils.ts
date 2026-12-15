import type { HotelMergeItem, HotelMergePreview, HotelMergeSummary } from "@ampm/core";

import { REQUEST_ID } from "./info-requests.test-utils";

/*
 * Test helpers for the merge review (D-198): an item, a preview and a merge's summary in the shapes the
 * API answers, all synthetic. Imported by tests only.
 */

export const MERGE_HASH = "a".repeat(64);
export const MERGE_HOTEL_ID = "018f0000-0000-7000-8000-0000000c3001";
export const MERGE_CONTACT_ID = "018f0000-0000-7000-8000-0000000c3101";

/** A field item, undecided, whose sides differ; override anything. */
export function mergeItemFixture(overrides: Partial<HotelMergeItem> = {}): HotelMergeItem {
  return {
    key: "field:city",
    kind: "field",
    section: "property",
    field: "city",
    audience: "client",
    current: "Udaipur",
    incoming: "Udaipur City",
    valueHash: MERGE_HASH,
    isSame: false,
    isIdentity: false,
    isEditOnly: false,
    flags: [],
    options: ["keep", "take", "edit"],
    suggested: null,
    decision: null,
    resolved: null,
    match: null,
    needsConfirmation: false,
    isConfirmed: false,
    slot: null,
    suggestedVenueType: null,
    rowKey: null,
    isShowable: false,
    ...overrides,
  };
}

/** A contact item for a new contact, decided "Add as new". */
export function mergeContactFixture(overrides: Partial<HotelMergeItem> = {}): HotelMergeItem {
  return mergeItemFixture({
    key: "contact:0",
    kind: "contact",
    section: "contact",
    field: null,
    current: null,
    incoming: {
      name: "Synthetic Sales",
      roleTitle: null,
      phone: null,
      email: "sales@lakeside.example",
    },
    options: ["create", "keep"],
    ...overrides,
  });
}

/** A preview of a live hotel's review with one undecided field: Apply is blocked. */
export function mergePreviewFixture(overrides: Partial<HotelMergePreview> = {}): HotelMergePreview {
  return {
    requestId: REQUEST_ID,
    revision: 1,
    reviewVersion: 3,
    photoPermission: "yes",
    hotelId: MERGE_HOTEL_ID,
    hotelStatus: "active",
    items: [mergeItemFixture()],
    warnings: [],
    blockers: [{ code: "undecided", message: "Decide this before Apply", itemKey: "field:city" }],
    draft: { decisions: {}, verify: [] },
    seen: { hotel: MERGE_HASH, contacts: [], rooms: [], venues: [] },
    rows: { rooms: [], venues: [] },
    planHash: "b".repeat(64),
    canMerge: false,
    ...overrides,
  };
}

/** What a merge answers. */
export function mergeSummaryFixture(overrides: Partial<HotelMergeSummary> = {}): HotelMergeSummary {
  return {
    requestId: REQUEST_ID,
    hotelId: MERGE_HOTEL_ID,
    isNewHotel: false,
    revision: 1,
    planHash: "b".repeat(64),
    mergedAt: "2026-12-15T10:00:00.000Z",
    fields: ["city"],
    contactsCreated: 1,
    contactsUpdated: 0,
    documentsAdopted: 1,
    documentsDeclined: 0,
    roomsCreated: 0,
    roomsUpdated: 0,
    venuesCreated: 0,
    venuesUpdated: 0,
    photosAdopted: 0,
    photosShown: 0,
    verified: ["profile"],
    photoPermission: "yes",
    hasOverride: false,
    ...overrides,
  };
}

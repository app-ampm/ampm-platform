import type { HotelMergeItem, MergeContactWrite, MergeWrites } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { requiredMergeKeys } from "./hotel-info-request-merge.grants.js";
import { noticeTargets } from "./hotel-info-request-merge.notices.js";
import type { MergeApplied } from "./hotel-info-request-merge.writer.js";

/*
 * Who a merge's notices go to, and the catalogue keys its writes need (D-198; plan §4.6, §9.3). Synthetic
 * addresses only.
 */

const NONE = { name: null, roleTitle: null, phone: null, email: null };

function contact(overrides: Partial<MergeContactWrite>): MergeContactWrite {
  return {
    itemKey: "contact:0",
    decision: "create",
    contactId: null,
    before: null,
    values: { ...NONE, name: "Synthetic Sales", email: "sales@synthetic.example" },
    makePrimary: false,
    previousEmail: null,
    ...overrides,
  };
}

function applied(contacts: MergeContactWrite[]): MergeApplied {
  const writes: MergeWrites = {
    hotel: {},
    fieldChanges: [],
    contacts,
    rows: [],
    files: [],
    photos: [],
  };
  return {
    hotelId: "0192f1a0-0000-7000-8000-0000000000a1",
    isNewHotel: false,
    writes,
    verified: [],
    photosShown: 0,
  };
}

describe("noticeTargets", () => {
  it("thanks the address AMPM entered, tells a changed contact's old address, and names an adopted email", () => {
    const changed = contact({
      itemKey: "contact:1",
      decision: "take",
      contactId: "0192f1a0-0000-7000-8000-0000000000c1",
      before: { ...NONE, name: "Synthetic GM", email: "old@synthetic.example" },
      values: { ...NONE, name: "Synthetic GM", email: "new@synthetic.example" },
      previousEmail: "old@synthetic.example",
    });
    expect(noticeTargets("gm@synthetic.example", applied([contact({}), changed]))).toEqual([
      { kind: "thanks", address: "gm@synthetic.example" },
      { kind: "named_contact", address: "sales@synthetic.example" },
      { kind: "contact_changed", address: "old@synthetic.example" },
      { kind: "named_contact", address: "new@synthetic.example" },
    ]);
  });

  it("sends nothing without a recipient or a new email, and each address once per kind", () => {
    const same = contact({
      decision: "take",
      before: { ...NONE, email: "sales@synthetic.example" },
    });
    expect(noticeTargets(null, applied([same]))).toEqual([]);
    const twice = [
      contact({}),
      contact({ itemKey: "contact:1", values: { ...NONE, email: "SALES@synthetic.example" } }),
    ];
    expect(noticeTargets(null, applied(twice))).toEqual([
      { kind: "named_contact", address: "sales@synthetic.example" },
    ]);
  });
});

describe("requiredMergeKeys", () => {
  const item = (kind: HotelMergeItem["kind"], resolved: HotelMergeItem["resolved"]) =>
    ({ kind, resolved, decision: null }) satisfies Pick<
      HotelMergeItem,
      "kind" | "resolved" | "decision"
    >;

  it("needs create on a new hotel, update on an existing one, and the keys of each kind written", () => {
    const items = [item("field", "take"), item("contact", "create"), item("file", "adopt")];
    expect(requiredMergeKeys({ items: items.map(full), isNewHotel: true, verifies: true })).toEqual(
      [
        "hotels.hotel_profiles_client_fields.create",
        "hotels.hotel_contacts.create",
        "hotels.hotel_documents.create",
        "hotels.verifications.create",
      ],
    );
    const kept = [item("field", "keep"), item("contact", "take"), item("file", "decline")];
    expect(
      requiredMergeKeys({ items: kept.map(full), isNewHotel: false, verifies: false }),
    ).toEqual(["hotels.hotel_contacts.update"]);
  });

  it("needs the rooms and venues keys for the rows written, and the media key for an adopted photo", () => {
    const items = [item("room", "create"), item("venue", "take"), item("photo", "adopt")];
    expect(
      requiredMergeKeys({ items: items.map(full), isNewHotel: false, verifies: false }),
    ).toEqual([
      "hotels.room_categories_venues.create",
      "hotels.room_categories_venues.update",
      "hotels.hotel_media_rights_status.update",
    ]);
    const kept = [item("room", "keep"), item("venue", "keep"), item("photo", "decline")];
    expect(
      requiredMergeKeys({ items: kept.map(full), isNewHotel: false, verifies: false }),
    ).toEqual([]);
  });
});

/** A whole item around the parts a key depends on. */
function full(part: Pick<HotelMergeItem, "kind" | "resolved" | "decision">): HotelMergeItem {
  return {
    key: "field:name",
    section: "property",
    field: null,
    audience: "client",
    current: null,
    incoming: null,
    valueHash: "a".repeat(64),
    currentHash: null,
    isMoved: false,
    isSame: false,
    isIdentity: false,
    isEditOnly: false,
    flags: [],
    options: [],
    suggested: null,
    match: null,
    needsConfirmation: false,
    isConfirmed: false,
    slot: null,
    suggestedVenueType: null,
    rowKey: null,
    isShowable: false,
    ...part,
  };
}

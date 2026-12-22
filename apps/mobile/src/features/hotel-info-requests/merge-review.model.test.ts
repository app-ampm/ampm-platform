import { isClientPhoto } from "../hotels-admin/hotel-readiness";
import { activationChecklist } from "./merge-checklist";
import {
  bulkTakeItems,
  contactRowRef,
  mergeEditValue,
  mergeFinal,
  mergeItemGroups,
  mergeItemTitle,
  mergeValueText,
  withBulkTake,
  withDecision,
  withOverride,
  withPrimary,
  withVerify,
} from "./merge-review.model";
import {
  mergeContactFixture,
  mergeItemFixture,
  mergeSummaryFixture,
  MERGE_HASH,
} from "./merge-review.test-utils";
import {
  hotelStaffDetailViewFixture,
  mediaAssetFixture,
} from "../hotels-admin/hotels-admin.test-utils";

/* The merge review's model (D-198; plan §4.6): pure, synthetic data only. */

const EMPTY = { decisions: {}, verify: [] };

describe("mergeItemGroups and mergeItemTitle", () => {
  it("groups fields by section, then contacts, then files, leaving empty groups out", () => {
    const items = [
      mergeItemFixture({ key: "field:minNights", field: "minNights", section: "booking_terms" }),
      mergeContactFixture(),
      mergeItemFixture(),
      mergeItemFixture({ key: "file:x", kind: "file", field: null, slot: "fact_sheet" }),
    ];
    expect(mergeItemGroups(items).map((group) => [group.heading, group.items.length])).toEqual([
      ["The hotel", 1],
      ["Booking terms", 1],
      ["Contacts", 1],
      ["Files", 1],
    ]);
  });

  it("names a field by its label, a contact by its row and a file by its slot", () => {
    expect(mergeItemTitle(mergeItemFixture({ field: "postalCode" }))).toBe("PIN code");
    expect(mergeItemTitle(mergeContactFixture({ key: "contact:2" }))).toBe("Contact 3");
    expect(contactRowRef(mergeContactFixture({ key: "contact:2" }))).toBe(2);
    const file = mergeItemFixture({ kind: "file", field: null, slot: "fact_sheet" });
    expect(mergeItemTitle(file)).toBe("Property fact sheet");
  });
});

describe("mergeValueText and mergeFinal", () => {
  it("writes each kind of value as text", () => {
    expect(mergeValueText(null)).toBe("Not given");
    expect(mergeValueText(["Spa", "Pool"])).toBe("Spa, Pool");
    expect(mergeValueText(true)).toBe("Yes");
    expect(mergeValueText({ value: 1200, unit: "sqm" })).toBe("1200 m²");
    expect(mergeValueText({ name: "A", roleTitle: null, phone: null, email: "a@b.example" })).toBe(
      "A, a@b.example",
    );
    expect(mergeValueText({ name: "f.pdf", kind: "pdf", sizeBytes: 10, caption: null })).toBe(
      "f.pdf",
    );
  });

  it("answers what Apply writes: nothing yet, AMPM's kept, the hotel's, an edit, or nothing", () => {
    expect(mergeFinal(mergeItemFixture())).toEqual({ state: "undecided" });
    expect(mergeFinal(mergeItemFixture({ resolved: "keep" }))).toEqual({
      state: "value",
      value: "Udaipur",
    });
    expect(mergeFinal(mergeItemFixture({ resolved: "take" }))).toEqual({
      state: "value",
      value: "Udaipur City",
    });
    const edited = mergeItemFixture({
      resolved: "edit",
      decision: { decision: "edit", valueHash: MERGE_HASH, value: "Lake City" },
    });
    expect(mergeFinal(edited)).toEqual({ state: "value", value: "Lake City" });
    expect(mergeFinal(mergeItemFixture({ resolved: "decline" }))).toEqual({ state: "none" });
  });
});

describe("the draft changes", () => {
  it("decides on the hash the reviewer saw, and drops an edit's value once it is no longer an edit", () => {
    const item = mergeItemFixture();
    const edited = withDecision(EMPTY, item, "edit", { value: "Lake City" });
    expect(edited.decisions["field:city"]).toEqual({
      decision: "edit",
      valueHash: MERGE_HASH,
      value: "Lake City",
    });
    expect(withDecision(edited, item, "keep").decisions["field:city"]).toEqual({
      decision: "keep",
      valueHash: MERGE_HASH,
    });
  });

  it("keeps one primary contact: making one clears the other, and a contact keeps its flag on a new decision", () => {
    const first = mergeContactFixture({ resolved: "create", suggested: "create" });
    const second = mergeContactFixture({
      key: "contact:1",
      resolved: "create",
      suggested: "create",
    });
    const one = withPrimary(EMPTY, first, true);
    expect(one.decisions["contact:0"]?.makePrimary).toBe(true);
    const two = withPrimary(one, second, true);
    expect(two.decisions["contact:0"]?.makePrimary).toBeNull();
    expect(two.decisions["contact:1"]?.makePrimary).toBe(true);
    expect(withDecision(two, second, "create").decisions["contact:1"]?.makePrimary).toBe(true);
  });

  it("bulk-takes only plain undecided fields: never identity, client text, a flagged value or a contact", () => {
    const plain = mergeItemFixture();
    const items = [
      plain,
      mergeItemFixture({ key: "field:name", isIdentity: true }),
      mergeItemFixture({ key: "field:descriptionClient", isEditOnly: true }),
      mergeItemFixture({ key: "field:accessNotes", flags: ["phone"] }),
      mergeItemFixture({ key: "field:state", resolved: "keep" }),
      mergeContactFixture(),
    ];
    expect(bulkTakeItems(items)).toEqual([plain]);
    expect(Object.keys(withBulkTake(EMPTY, items).decisions)).toEqual(["field:city"]);
  });

  it("ticks and unticks a group, and clears a blank override reason", () => {
    const ticked = withVerify(EMPTY, "profile", true);
    expect(ticked.verify).toEqual(["profile"]);
    expect(withVerify(ticked, "profile", false).verify).toEqual([]);
    expect(withOverride(EMPTY, "  ").overrideReason).toBeNull();
    expect(withOverride(EMPTY, " Confirmed by phone. ").overrideReason).toBe("Confirmed by phone.");
  });

  it("reads a typed edit as a list, a number or text, and refuses what does not fit", () => {
    expect(mergeEditValue("list", "Spa\n\n Pool ")).toEqual(["Spa", "Pool"]);
    expect(mergeEditValue("number", "12.5")).toBe(12.5);
    expect(mergeEditValue("number", "twelve")).toBeNull();
    expect(mergeEditValue("text", "   ")).toBeNull();
  });
});

describe("activationChecklist", () => {
  it("checks the description, destination, rooms or venues, a client photo and the 7.5 answer", () => {
    const hotel = hotelStaffDetailViewFixture({ descriptionClient: null, rooms: [], venues: [] });
    const internal = mediaAssetFixture({ visibility: "internal" });
    const summary = mergeSummaryFixture({ isNewHotel: true, photoPermission: "no" });
    const lines = activationChecklist(hotel, [internal], summary);
    expect(lines.map((line) => [line.key, line.isDone])).toEqual([
      ["description", false],
      ["destination", hotel.destination.status === "active"],
      ["roomOrVenue", false],
      ["photo", false],
      ["sevenFive", false],
    ]);
    expect(activationChecklist(hotel, [], { ...summary, hasOverride: true })[4]?.isDone).toBe(true);
  });

  it("counts a clean image shown to clients, not one waiting for consent", () => {
    const shown = mediaAssetFixture({
      kind: "image",
      scanStatus: "clean",
      visibility: "client",
      rightsStatus: "licensed",
    });
    expect(isClientPhoto(shown)).toBe(true);
    expect(isClientPhoto({ ...shown, rightsStatus: "consent_required" })).toBe(false);
    expect(isClientPhoto({ ...shown, scanStatus: "pending" })).toBe(false);
  });
});

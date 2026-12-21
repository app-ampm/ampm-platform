import { describe, expect, it } from "vitest";

import type { HotelMergeDecisionEntry } from "../../schemas/hotel-form-merge";
import { planMerge } from "./merge-plan";
import { answersOf, inputOf } from "./merge-test-input";
import type { MergeFile, MergeInput, MergeRow } from "./merge-types";

/*
 * The review's warnings follow what saving would leave on the hotel: gone once the reviewer corrects the
 * line or keeps AMPM's own, there when they type the mistake themselves. Synthetic data only.
 */

const ROW_A = "0190a3b4-0000-7000-8000-0000000000a1";
const ROW_B = "0190a3b4-0000-7000-8000-0000000000a2";
const FILE_ID = "0190a3b4-0000-7000-8000-0000000000c1";
const PHONE_TEXT = "Lawns by the lake. Call +91 98765 43210";

const hotelWith = (fields: Record<string, unknown>): MergeInput["hotel"] => ({
  id: "0190a3b4-0000-7000-8000-0000000000aa",
  status: "active",
  fields,
});

/** Each warning as `code item`, the way the screen names its line. */
const warningsOf = (input: MergeInput): string[] =>
  planMerge(input).warnings.map(({ code, itemKey }) => `${code} ${itemKey ?? "-"}`);

/** The input with one more decision, on the value now submitted. */
function decide(
  input: MergeInput,
  key: string,
  entry: Omit<HotelMergeDecisionEntry, "valueHash">,
): MergeInput {
  const valueHash = planMerge(input).items.find((item) => item.key === key)?.valueHash ?? "";
  const decisions = { ...input.draft.decisions, [key]: { ...entry, valueHash } };
  return { ...input, draft: { ...input.draft, decisions } };
}

const venue = (fields: Record<string, unknown>): MergeInput["answers"] =>
  answersOf({ venues: { rows: [{ rowId: ROW_A, name: "Durbar Hall", ...fields }] } });

const storedVenue = (fields: Record<string, unknown>): MergeRow => ({
  id: "0190a3b4-0000-7000-8000-0000000000b2",
  name: "Durbar Hall",
  fields: { name: "Durbar Hall", venueType: "ballroom", setting: "indoor", ...fields },
  updatedAt: "2026-12-01T10:00:00.123Z",
});

describe("a warning about a field", () => {
  const stay = inputOf({
    answers: answersOf({ booking_terms: { minNights: 10 } }),
    hotel: hotelWith({ minNights: 2 }),
  });

  it("goes once the reviewer corrects the line, or keeps AMPM's own value", () => {
    expect(warningsOf(stay)).toEqual(["min_nights field:minNights"]);
    expect(warningsOf(decide(stay, "field:minNights", { decision: "take" }))).toHaveLength(1);
    expect(warningsOf(decide(stay, "field:minNights", { decision: "edit", value: 3 }))).toEqual([]);
    expect(warningsOf(decide(stay, "field:minNights", { decision: "keep" }))).toEqual([]);
  });

  it("comes when the reviewer types the mistake", () => {
    const plain = inputOf({
      answers: answersOf({ booking_terms: { minNights: 3 } }),
      hotel: hotelWith({ minNights: 2 }),
    });
    expect(warningsOf(plain)).toEqual([]);
    expect(warningsOf(decide(plain, "field:minNights", { decision: "edit", value: 30 }))).toEqual([
      "min_nights field:minNights",
    ]);
  });

  it("weighs a drive's distance against the time AMPM keeps when the hotel gave only one", () => {
    const input = inputOf({
      answers: answersOf({ property: { airport: { km: 240 } } }),
      hotel: hotelWith({ airportDistanceKm: 24, airportDriveMinutes: 40 }),
    });
    expect(warningsOf(input)).toEqual(["drive_speed field:airportDistanceKm"]);
    expect(warningsOf(decide(input, "field:airportDistanceKm", { decision: "keep" }))).toEqual([]);
  });
});

describe("the total rooms warning", () => {
  const rooms = (totalRooms: number) =>
    inputOf({
      answers: answersOf({
        rooms: {
          totalRooms,
          rows: [
            { rowId: ROW_A, name: "Deluxe", roomCount: 20 },
            { rowId: ROW_B, name: "Garden Cottage", roomCount: 5 },
          ],
        },
      }),
    });

  it("adds up the categories that will be saved, leaving out one that is not added", () => {
    expect(warningsOf(rooms(25))).toEqual([]);
    expect(warningsOf(rooms(20))).toEqual(["total_rooms field:totalRooms"]);
    expect(warningsOf(decide(rooms(20), `room:${ROW_B}`, { decision: "keep" }))).toEqual([]);
  });

  it("goes once the total is corrected", () => {
    const corrected = decide(rooms(50), "field:totalRooms", { decision: "edit", value: 25 });
    expect(warningsOf(corrected)).toEqual([]);
  });
});

describe("a warning about a venue", () => {
  it("compares the area the hotel gave with the length and width AMPM keeps", () => {
    const input = inputOf({
      answers: venue({ area: { unit: "sqft", value: 10_764 } }),
      venues: [storedVenue({ areaSqm: 100, areaSqft: 1076, lengthM: 10, widthM: 10 })],
    });
    expect(warningsOf(input)).toEqual([`venue_area venue:${ROW_A}`]);
    expect(warningsOf(decide(input, `venue:${ROW_A}`, { decision: "keep" }))).toEqual([]);
  });

  it("says when notes AMPM keeps give other numbers than the hotel now does", () => {
    const stored = storedVenue({ capacityBanquet: 700, capacityNotes: "600 to 700 seated" });
    const input = inputOf({ answers: venue({ seated: 400 }), venues: [stored] });
    expect(warningsOf(input)).toEqual([`capacity_notes venue:${ROW_A}`]);
    const range = inputOf({
      answers: venue({ seated: { min: 350, max: 400 } }),
      venues: [stored],
    });
    expect(warningsOf(range)).toEqual([]);
  });
});

describe("the contact details warning", () => {
  it("reads what the reviewer writes for clients, not only what the hotel wrote", () => {
    const input = inputOf({ answers: answersOf({ property: { description: PHONE_TEXT } }) });
    const key = "field:descriptionClient";
    expect(warningsOf(input)).toEqual([`contact_details ${key}`]);
    const clean = decide(input, key, { decision: "edit", value: "Lawns by the lake." });
    expect(warningsOf(clean)).toEqual([]);
    const copied = decide(input, key, { decision: "edit", value: PHONE_TEXT });
    expect(warningsOf(copied)).toEqual([`contact_details ${key}`]);
  });

  it("covers a room's description and the short texts its row carries", () => {
    const rooms = (row: Record<string, unknown>) =>
      inputOf({
        answers: answersOf({ rooms: { rows: [{ rowId: ROW_A, name: "Suite", ...row }] } }),
      });
    const key = `room:${ROW_A}`;
    const plain = rooms({ roomCount: 4 });
    const typed = decide(plain, key, { decision: "create", value: PHONE_TEXT });
    expect(warningsOf(typed)).toEqual([`contact_details ${key}`]);
    expect(warningsOf(rooms({ viewLabel: "Book at suites@lake.example" }))).toEqual([
      `contact_details ${key}`,
    ]);
    // The hotel's notes are never saved as they stand, so once the row is decided they are no risk.
    const noted = rooms({ notes: PHONE_TEXT });
    expect(warningsOf(decide(noted, key, { decision: "create" }))).toEqual([]);
  });

  it("covers a photo's caption", () => {
    const file: MergeFile = {
      id: FILE_ID,
      slot: "photo_property",
      rowId: null,
      kind: "jpeg",
      sizeBytes: 2048,
      sha256: "d".repeat(64),
      caption: null,
      name: "lawn.jpg",
      documentId: null,
      mediaId: "0190a3b4-0000-7000-8000-0000000000c2",
      isDocument: false,
      isRemoved: false,
      isAdopted: false,
    };
    const input = inputOf({ files: [file] });
    const key = `photo:${FILE_ID}`;
    expect(warningsOf(input)).toEqual([]);
    const adopted = decide(input, key, { decision: "adopt", value: PHONE_TEXT });
    expect(warningsOf(adopted)).toEqual([`contact_details ${key}`]);
  });

  it("leaves out the hotel's own links and AMPM's internal notes", () => {
    const answers = answersOf({
      property: { website: "https://lake.example" },
      booking_terms: { notes: PHONE_TEXT },
    });
    expect(warningsOf(inputOf({ answers }))).toEqual([]);
  });
});

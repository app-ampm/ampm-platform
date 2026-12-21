import { describe, expect, it } from "vitest";

import { similarRows, suggestVenueType } from "../../hotel-row-match";
import type { HotelMergeDecisionEntry, HotelMergeItem } from "../../schemas/hotel-form-merge";
import { planMerge } from "./merge-plan";
import { answersOf, inputOf } from "./merge-test-input";
import type { MergeFile, MergeInput, MergeRow } from "./merge-types";
import { mergeWrites } from "./merge-writes";

/* Rooms, venues and photos in the merge (D-200; plan §4.6 Rows and Files). Synthetic data only. */

const ROW_A = "0190a3b4-0000-7000-8000-0000000000a1";
const ROW_B = "0190a3b4-0000-7000-8000-0000000000a2";
const ROOM_ID = "0190a3b4-0000-7000-8000-0000000000b1";
const VENUE_ID = "0190a3b4-0000-7000-8000-0000000000b2";
const FILE_ID = "0190a3b4-0000-7000-8000-0000000000c1";
const MEDIA_ID = "0190a3b4-0000-7000-8000-0000000000c2";
const UPDATED = "2026-12-01T10:00:00.123Z";

const storedRoom: MergeRow = {
  id: ROOM_ID,
  name: "Lake View Suite",
  fields: { name: "Lake View Suite", roomCount: 3, sizeSqm: 60, description: "Old text" },
  updatedAt: UPDATED,
};

const storedVenue: MergeRow = {
  id: VENUE_ID,
  name: "Durbar Hall",
  fields: { name: "Durbar Hall", venueType: "ballroom", setting: "indoor", capacityBanquet: 200 },
  updatedAt: UPDATED,
};

function photo(overrides: Partial<MergeFile> = {}): MergeFile {
  return {
    id: FILE_ID,
    slot: "photo_room",
    rowId: ROW_A,
    kind: "jpeg",
    sizeBytes: 2048,
    sha256: "d".repeat(64),
    caption: "Call +91 98765 43210",
    name: "suite.jpg",
    documentId: null,
    mediaId: MEDIA_ID,
    isDocument: false,
    isRemoved: false,
    isAdopted: false,
    ...overrides,
  };
}

const item = (input: MergeInput, key: string): HotelMergeItem | undefined =>
  planMerge(input).items.find((entry) => entry.key === key);

/** The input with one decision stored on an item's current value hash. */
function decide(
  input: MergeInput,
  key: string,
  entry: Omit<HotelMergeDecisionEntry, "valueHash">,
): MergeInput {
  const valueHash = item(input, key)?.valueHash ?? "";
  const decisions = { ...input.draft.decisions, [key]: { ...entry, valueHash } };
  return { ...input, draft: { ...input.draft, decisions } };
}

describe("row items", () => {
  it("pre-selects an exact name match and updates only what changes, never the hotel's notes", () => {
    const input = inputOf({
      answers: answersOf({
        rooms: {
          rows: [{ rowId: ROW_A, name: "lake view  suite", roomCount: 4, notes: "New text" }],
        },
      }),
      rooms: [storedRoom],
    });
    const room = item(input, `room:${ROW_A}`);
    expect(room).toMatchObject({ resolved: "take", match: { by: "name", ids: [ROOM_ID] } });
    expect(mergeWrites(planMerge(input).items, input).rows).toEqual([
      {
        itemKey: `room:${ROW_A}`,
        kind: "room",
        decision: "take",
        rowId: ROOM_ID,
        updatedAt: UPDATED,
        before: storedRoom.fields,
        values: { roomCount: 4 },
      },
    ]);
    const edited = decide(input, `room:${ROW_A}`, { decision: "take", value: "Reviewed text" });
    expect(mergeWrites(planMerge(edited).items, edited).rows[0]?.values).toEqual({
      roomCount: 4,
      description: "Reviewed text",
    });
  });

  it("suggests similar names without deciding, and adds as new when nothing is similar", () => {
    const input = inputOf({
      answers: answersOf({
        rooms: {
          rows: [
            { rowId: ROW_A, name: "Lakeview Suite", roomCount: 2 },
            { rowId: ROW_B, name: "Garden Cottage", roomCount: 5 },
          ],
        },
      }),
      rooms: [storedRoom],
    });
    expect(item(input, `room:${ROW_A}`)).toMatchObject({
      resolved: null,
      options: ["create", "take", "keep"],
      match: { by: "similar", ids: [ROOM_ID] },
    });
    expect(item(input, `room:${ROW_B}`)).toMatchObject({ resolved: "create", match: null });
    const picked = decide(input, `room:${ROW_A}`, { decision: "take", rowId: ROOM_ID });
    const [update, created] = mergeWrites(planMerge(picked).items, picked).rows;
    expect(update).toMatchObject({ rowId: ROOM_ID, values: { roomCount: 2 } });
    expect(created).toMatchObject({
      decision: "create",
      rowId: null,
      values: { name: "Garden Cottage", roomCount: 5 },
    });
  });

  it("is the same when nothing differs, and only skips a name the hotel gave twice", () => {
    const input = inputOf({
      answers: answersOf({
        rooms: {
          rows: [
            { rowId: ROW_A, name: "Lake View Suite", roomCount: 3 },
            { rowId: ROW_B, name: "Lake view suite", roomCount: 9 },
          ],
        },
      }),
      rooms: [storedRoom],
    });
    expect(item(input, `room:${ROW_A}`)).toMatchObject({ isSame: true, resolved: null });
    expect(item(input, `room:${ROW_B}`)).toMatchObject({ options: ["keep"], resolved: "keep" });
    expect(planMerge(input).blockers).toEqual([]);
  });

  it("blocks a new venue until it has a type and a setting, suggesting the type from its name", () => {
    const input = inputOf({
      answers: answersOf({ venues: { rows: [{ rowId: ROW_A, name: "Sunset Lawn" }] } }),
    });
    expect(item(input, `venue:${ROW_A}`)).toMatchObject({
      resolved: "create",
      suggestedVenueType: "lawn",
    });
    expect(planMerge(input).blockers.map((blocker) => blocker.code)).toEqual([
      "venue_type",
      "venue_setting",
    ]);
    const chosen = decide(input, `venue:${ROW_A}`, {
      decision: "create",
      venueType: "lawn",
      setting: "outdoor",
    });
    expect(planMerge(chosen).blockers).toEqual([]);
    expect(mergeWrites(planMerge(chosen).items, chosen).rows[0]?.values).toEqual({
      name: "Sunset Lawn",
      venueType: "lawn",
      setting: "outdoor",
    });
  });

  it("maps seated to banquet and floating to reception, at the top of a range, and blocks two rows on one", () => {
    const input = inputOf({
      answers: answersOf({
        venues: {
          rows: [
            { rowId: ROW_A, name: "Durbar Hall", seated: { min: 150, max: 180 }, floating: 300 },
            { rowId: ROW_B, name: "Durbar Hall Annexe", seated: 40 },
          ],
        },
      }),
      venues: [storedVenue],
    });
    expect(item(input, `venue:${ROW_A}`)?.incoming).toMatchObject({
      capacityBanquet: 180,
      capacityReception: 300,
    });
    const both = decide(input, `venue:${ROW_B}`, { decision: "take", rowId: VENUE_ID });
    expect(planMerge(both).blockers.map((blocker) => blocker.code)).toContain("same_row");
  });

  it("warns of a venue whose area and length × width disagree, and of seated above floating", () => {
    const input = inputOf({
      answers: answersOf({
        venues: {
          rows: [
            {
              rowId: ROW_A,
              name: "Durbar Hall",
              area: { unit: "sqm", value: 500 },
              lengthM: 10,
              widthM: 10,
              seated: 300,
              floating: 200,
            },
          ],
        },
      }),
      venues: [storedVenue],
    });
    expect(planMerge(input).warnings.map((warning) => warning.code)).toEqual(
      expect.arrayContaining(["venue_area", "seated_above_floating"]),
    );
  });
});

describe("a venue's capacity ranges", () => {
  const written = (row: Record<string, unknown>) => {
    const input = inputOf({
      answers: answersOf({ venues: { rows: [{ rowId: ROW_A, name: "Lake Lawn", ...row }] } }),
    });
    return mergeWrites(planMerge(input).items, input).rows[0]?.values;
  };

  it("keep the most guests as the capacity, and the range in the capacity notes", () => {
    expect(
      written({ seated: { min: 600, max: 700 }, floating: { min: 1000, max: 1200 } }),
    ).toMatchObject({
      capacityBanquet: 700,
      capacityReception: 1200,
      capacityNotes: "600 to 700 seated, 1,000 to 1,200 floating",
    });
    expect(written({ seated: 300, floating: { min: 400, max: 450 } })).toMatchObject({
      capacityNotes: "400 to 450 floating",
    });
  });

  it("write no notes for one number", () => {
    expect(written({ seated: 300 })).not.toHaveProperty("capacityNotes");
    expect(written({ seated: { min: 300, max: 300 } })).not.toHaveProperty("capacityNotes");
  });
});

describe("photo items", () => {
  const rooms = { rows: [{ rowId: ROW_A, name: "Lake View Suite", roomCount: 4 }] };

  it("files an adopted photo under the row it was sent on, internal unless the hotel allowed it", () => {
    const input = inputOf({ answers: answersOf({ rooms }), rooms: [storedRoom], files: [photo()] });
    const key = `photo:${FILE_ID}`;
    expect(item(input, key)).toMatchObject({
      resolved: null,
      rowKey: `room:${ROW_A}`,
      isShowable: false,
      flags: ["phone"],
    });
    const shown = decide(input, key, { decision: "adopt", showToClients: true });
    expect(planMerge(shown).blockers.map((blocker) => blocker.code)).toEqual(["not_showable"]);
    const allowed = { ...shown, showableHashes: ["d".repeat(64)] };
    expect(planMerge(allowed).blockers).toEqual([]);
    expect(mergeWrites(planMerge(allowed).items, allowed).photos).toEqual([
      {
        itemKey: key,
        fileId: FILE_ID,
        mediaId: MEDIA_ID,
        isAdopted: true,
        purpose: "room",
        subject: { type: "room", rowId: ROOM_ID, rowKey: null },
        showToClients: true,
        caption: null,
      },
    ]);
  });

  it("asks nothing about a photo an earlier merge filed on the hotel", () => {
    const answers = answersOf({ rooms });
    const input = inputOf({ answers, rooms: [storedRoom], files: [photo({ isAdopted: true })] });
    expect(item(input, `photo:${FILE_ID}`)).toMatchObject({ isSame: true, options: [] });
    expect(planMerge(input).blockers).toEqual([]);
    expect(mergeWrites(planMerge(input).items, input).photos).toEqual([]);
  });

  it("follows its row when the row is added, and blocks when the row lands nowhere", () => {
    const key = `photo:${FILE_ID}`;
    const fresh = inputOf({ answers: answersOf({ rooms }), files: [photo()] });
    const adopted = decide(fresh, key, { decision: "adopt" });
    expect(mergeWrites(planMerge(adopted).items, adopted).photos[0]?.subject).toEqual({
      type: "room",
      rowId: null,
      rowKey: `room:${ROW_A}`,
    });
    const skipped = decide(adopted, `room:${ROW_A}`, { decision: "keep" });
    expect(planMerge(skipped).blockers.map((blocker) => blocker.code)).toEqual(["no_subject"]);
    const property = decide(skipped, key, { decision: "adopt", purpose: "property" });
    expect(planMerge(property).blockers).toEqual([]);
  });
});

describe("similarRows and suggestVenueType", () => {
  it("finds near names, not the same name, and reads a type from a venue's name", () => {
    const rows = [
      { id: "1", name: "Lake View Suite" },
      { id: "2", name: "Garden Room" },
    ];
    expect(similarRows(rows, "Lake View Suites").map((row) => row.id)).toEqual(["1"]);
    expect(similarRows(rows, "lake view suite")).toEqual([]);
    expect(suggestVenueType("The Royal Ballroom")).toBe("ballroom");
    expect(suggestVenueType("Sunset Point")).toBeNull();
  });
});

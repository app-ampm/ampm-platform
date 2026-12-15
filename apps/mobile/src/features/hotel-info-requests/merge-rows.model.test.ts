import { mergeItemGroups, mergeItemTitle, mergeSideText } from "./merge-review.model";
import {
  chosenRow,
  decisionChoice,
  itemTextStart,
  photoRowChoice,
  photoRowOptions,
  photoRowValue,
  purposeChoice,
  rowOptions,
  SENT_ROW,
  venueChoiceOf,
  withRowChoice,
} from "./merge-rows.model";
import {
  MERGE_HASH,
  MERGE_ROOM_ID,
  MERGE_ROWS,
  MERGE_VENUE_ID,
  mergePhotoFixture,
  mergeRoomFixture,
  mergeVenueFixture,
} from "./merge-review.test-utils";

/* The merge review's rooms, venues and photos (D-200; plan §4.6): pure, synthetic data only. */

const EMPTY = { decisions: {}, verify: [] };

describe("rows and photos in the review's groups", () => {
  it("groups rooms, venues and photos apart, titles them, and reads a row on one line", () => {
    const room = mergeRoomFixture();
    const groups = mergeItemGroups([mergePhotoFixture(), mergeVenueFixture(), room]);
    expect(groups.map((group) => group.heading)).toEqual(["Rooms", "Venues", "Photos"]);
    expect(mergeItemTitle(room)).toBe("Deluxe Room");
    expect(mergeItemTitle(mergePhotoFixture())).toBe("Photos of this room category: suite.jpg");
    expect(mergeSideText(room, room.incoming)).toBe("Rooms 10");
    expect(mergeSideText(room, { name: "X", sizeSqft: 450 })).toBe("450 sq ft");
  });
});

describe("the row Use the hotel's updates", () => {
  it("lists the matches first, keeps the exact match, and names the closest row for a take", () => {
    const similar = mergeRoomFixture({
      match: { by: "similar", ids: ["018f0000-0000-7000-8000-0000000c3202"] },
      options: ["create", "take", "keep"],
      resolved: null,
    });
    expect(rowOptions(similar, MERGE_ROWS).map((option) => option.label)).toEqual([
      "Garden Suite",
      "Deluxe Room",
    ]);
    expect(chosenRow(mergeRoomFixture())).toBe(MERGE_ROOM_ID);
    expect(chosenRow(similar)).toBeNull();
    expect(decisionChoice(similar, "take", MERGE_ROWS)).toEqual({
      rowId: "018f0000-0000-7000-8000-0000000c3202",
    });
    expect(decisionChoice(mergeRoomFixture(), "take", MERGE_ROWS)).toEqual({});
    expect(decisionChoice(similar, "create", MERGE_ROWS)).toEqual({});
  });

  it("keeps the decision and the other choices when one choice changes", () => {
    const venue = mergeVenueFixture();
    const typed = withRowChoice(EMPTY, venue, { venueType: "lawn" });
    expect(typed.decisions[venue.key]).toEqual({
      decision: "create",
      valueHash: MERGE_HASH,
      venueType: "lawn",
    });
    const set = withRowChoice(typed, venue, { setting: "semi_open" });
    expect(set.decisions[venue.key]).toMatchObject({ venueType: "lawn", setting: "semi_open" });
    const undecided = mergeRoomFixture({ resolved: null, suggested: null, decision: null });
    expect(withRowChoice(EMPTY, undecided, { rowId: MERGE_ROOM_ID })).toBe(EMPTY);
  });

  it("reads a venue's type and setting, the reviewer's over the hotel's", () => {
    expect(venueChoiceOf(mergeVenueFixture())).toEqual({ venueType: null, setting: "outdoor" });
    const chosen = mergeVenueFixture({
      decision: { decision: "create", valueHash: MERGE_HASH, venueType: "lawn", setting: "indoor" },
    });
    expect(venueChoiceOf(chosen)).toEqual({ venueType: "lawn", setting: "indoor" });
  });
});

describe("a photo's choices", () => {
  it("offers the row it was sent with, then the live rows of its purpose, and none for another", () => {
    const photo = mergePhotoFixture();
    expect(photoRowOptions(photo, MERGE_ROWS, "Sent with").map((option) => option.value)).toEqual([
      SENT_ROW,
      MERGE_ROOM_ID,
      "018f0000-0000-7000-8000-0000000c3202",
    ]);
    expect(photoRowValue(photo)).toBe(SENT_ROW);
    const venue = mergePhotoFixture({
      decision: { decision: "adopt", valueHash: MERGE_HASH, purpose: "venue" },
    });
    expect(photoRowOptions(venue, MERGE_ROWS, "Sent with")).toEqual([
      { value: MERGE_VENUE_ID, label: "Old Hall" },
    ]);
    expect(photoRowValue(venue)).toBeNull();
    const dining = mergePhotoFixture({
      decision: { decision: "adopt", valueHash: MERGE_HASH, purpose: "dining" },
    });
    expect(photoRowOptions(dining, MERGE_ROWS, "Sent with")).toEqual([]);
  });

  it("drops a picked row with a new purpose, and names no row for the one it was sent with", () => {
    expect(purposeChoice("venue")).toEqual({ purpose: "venue", subjectId: null });
    expect(purposeChoice("nonsense")).toEqual({});
    expect(photoRowChoice(SENT_ROW)).toEqual({ subjectId: null });
    expect(photoRowChoice(MERGE_ROOM_ID)).toEqual({ subjectId: MERGE_ROOM_ID });
  });

  it("starts a caption or description from the reviewer's, else the hotel's", () => {
    expect(itemTextStart(mergePhotoFixture())).toBe("The suite");
    expect(itemTextStart(mergeRoomFixture())).toBe("Lake facing");
    const written = mergeRoomFixture({
      decision: { decision: "take", valueHash: MERGE_HASH, value: "Our words" },
    });
    expect(itemTextStart(written)).toBe("Our words");
  });
});

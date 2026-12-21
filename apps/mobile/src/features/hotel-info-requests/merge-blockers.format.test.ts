import type { HotelMergeNote } from "@ampm/core";

import { blockerTexts } from "./merge-blockers.format";
import { mergeVenueFixture } from "./merge-review.test-utils";

const VENUE = mergeVenueFixture();
const textsOf = (blockers: HotelMergeNote[]) => blockerTexts({ blockers, items: [VENUE] });

const undecided = (itemKey: string) => ({
  code: "undecided",
  message: "Decide this before Apply",
  itemKey,
});

describe("blockerTexts", () => {
  it("counts the lines without a choice instead of repeating the note", () => {
    expect(textsOf([undecided("field:city")])).toEqual(["One line still needs a choice."]);
    expect(textsOf([undecided("field:city"), undecided("field:name")])).toEqual([
      "2 lines still need a choice.",
    ]);
  });

  it("puts the planner's notes in the page's words, each once, after the choices", () => {
    const unconfirmed = { code: "unconfirmed", message: "Record how…", itemKey: "contact:a" };
    expect(
      textsOf([unconfirmed, { ...unconfirmed, itemKey: "contact:b" }, undecided("field:city")]),
    ).toEqual(["One line still needs a choice.", "Say how you checked a contact’s new details."]);
  });

  it("keeps the planner's own words for a note it does not know", () => {
    const note = { code: "no_name", message: "The new hotel needs a name", itemKey: null };
    expect(textsOf([note])).toEqual(["The new hotel needs a name"]);
  });

  it("names the line a note is about, so staff know which venue it means", () => {
    const note = { code: "venue_type", message: "Choose a venue type", itemKey: VENUE.key };
    expect(textsOf([note])).toEqual(["Sunset Lawn: Choose a venue type"]);
  });

  it("says nothing when nothing blocks", () => {
    expect(textsOf([])).toEqual([]);
  });
});

import { blockerTexts } from "./merge-blockers.format";

const undecided = (itemKey: string) => ({
  code: "undecided",
  message: "Decide this before Apply",
  itemKey,
});

describe("blockerTexts", () => {
  it("counts the lines without a choice instead of repeating the note", () => {
    expect(blockerTexts([undecided("field:city")])).toEqual(["One line still needs a choice."]);
    expect(blockerTexts([undecided("field:city"), undecided("field:name")])).toEqual([
      "2 lines still need a choice.",
    ]);
  });

  it("puts the planner's notes in the page's words, each once, after the choices", () => {
    const unconfirmed = { code: "unconfirmed", message: "Record how…", itemKey: "contact:a" };
    expect(
      blockerTexts([
        unconfirmed,
        { ...unconfirmed, itemKey: "contact:b" },
        undecided("field:city"),
      ]),
    ).toEqual(["One line still needs a choice.", "Say how you checked a contact’s new details."]);
  });

  it("keeps the planner's own words for a note it does not know", () => {
    const note = { code: "no_name", message: "The new hotel needs a name", itemKey: null };
    expect(blockerTexts([note])).toEqual(["The new hotel needs a name"]);
  });

  it("says nothing when nothing blocks", () => {
    expect(blockerTexts([])).toEqual([]);
  });
});

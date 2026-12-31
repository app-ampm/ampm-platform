import { setToday } from "../../test/clock";
import { sangeet, SANGEET_ID } from "../wedding-readiness/readiness.test-utils";
import { bodyOf, draftFrom, editsOf, errorsOf, ownerDraftFrom, ownerSent } from "./lost-item-form";
import {
  foundWords,
  inTwo,
  itemSummary,
  lostPropertyHref,
  openTitle,
  settledWords,
  whoseWords,
} from "./lost-property.format";
import { CHARGER, lostItem, MEERA, SHAWL } from "./lost-property.test-utils";

const EARRING = lostItem();
const BACK = lostItem({ status: "returned", owner: MEERA, settledAt: "2027-02-15T06:00:00.000Z" });
const FUNCTIONS = [sangeet(null).function];

describe("what was found, in words (D-425)", () => {
  beforeEach(() => setToday("2027-02-14T11:00:00+05:30"));

  it("counts what waits", () => {
    const { open, settled } = inTwo([EARRING, SHAWL, CHARGER, BACK]);
    expect([open.length, settled.length]).toEqual([2, 2]);
    expect([0, 1, 2].map(openTitle)).toEqual([
      "Everything is settled",
      "One thing to give back",
      "Two things to give back",
    ]);
  });

  it("says where and when, where it stands and what became of it", () => {
    expect(foundWords(EARRING, FUNCTIONS)).toBe("By the stage, Sangeet, 13 February");
    expect(foundWords(CHARGER, FUNCTIONS)).toBe("By the stage, 13 February");
    expect(whoseWords(EARRING)).toBe("Nobody knows whose");
    expect(whoseWords(SHAWL)).toBe("Kept for Meera Kapoor");
    expect(settledWords(CHARGER)).toBe("Left with the front desk");
    expect(settledWords(BACK)).toBe("Given back to Meera Kapoor, Kapoor family");
    expect(itemSummary(SHAWL, FUNCTIONS)).toBe(
      "Red shawl. By the stage, Sangeet, 13 February. Kept for Meera Kapoor",
    );
    expect(lostPropertyHref("w1")).toMatchObject({ params: { projectId: "w1" } });
  });
});

describe("its forms", () => {
  it("start today, at the function that is on", () => {
    setToday("2027-02-13T22:00:00+05:30");
    const draft = draftFrom({ item: null, functions: FUNCTIONS });
    expect(draft).toMatchObject({ functionId: SANGEET_ID, foundOn: "2027-02-13", what: "" });
    expect(draftFrom(null).functionId).toBe("none");
  });

  it("want what it is, where it was, and a day that has been", () => {
    const wrong = { ...draftFrom(null), foundOn: "2027-02-14" };
    expect(errorsOf(wrong, "2027-02-13")).toEqual({
      what: "Say what it is",
      place: "Say where it was found",
      foundOn: "That day is still to come",
    });
    expect(errorsOf({ ...wrong, foundOn: "" }, "2027-02-13").foundOn).toBe(
      "Choose the day it was found",
    );
  });

  it("send only what was changed", () => {
    const draft = draftFrom({ item: EARRING, functions: [] });
    expect(editsOf(draft, EARRING)).toEqual({});
    expect(editsOf({ ...draft, keptAt: " " }, EARRING)).toEqual({ keptAt: null });
    expect(bodyOf({ ...draft, functionId: "none" })).toMatchObject({ functionId: null });
  });

  it("take a guest that was pressed, or a name", () => {
    expect(ownerSent(ownerDraftFrom(SHAWL))).toEqual({ guestId: MEERA.guestId });
    const stranger = { owner: { guestId: null, name: "Sunny", household: null } };
    expect(ownerSent(ownerDraftFrom(stranger))).toEqual({ name: "Sunny" });
    expect(ownerSent(ownerDraftFrom(EARRING))).toBeNull();
  });
});

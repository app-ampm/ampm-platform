import { describe, expect, it } from "vitest";

import { peopleOf } from "./coming";
import { EMPTY_DRAFT, withAnswer } from "./rsvp-draft";
import { HOUSEHOLD, MEERA, MEHENDI, ROHAN, SANGEET } from "./rsvp.test-utils";

/* Who comes to what, from what AMPM knows and what was pressed (AC-10.2). */

const line = (pressed = EMPTY_DRAFT.coming) =>
  peopleOf(HOUSEHOLD, pressed).map(({ name, coming, asked }) => `${name} ${coming} of ${asked}`);

describe("peopleOf", () => {
  it("counts an answer not given yet as coming, and one AMPM was told as it was told", () => {
    expect(line()).toEqual(["Rohan 2 of 2", "Meera 0 of 1"]);
  });

  it("puts what was pressed before both", () => {
    const off = { guestId: ROHAN, functionId: MEHENDI, isComing: false };
    const on = { guestId: MEERA, functionId: SANGEET, isComing: true };
    expect(line(withAnswer(withAnswer(EMPTY_DRAFT, off), on).coming)).toEqual([
      "Rohan 1 of 2",
      "Meera 1 of 1",
    ]);
  });

  it("gives each person a place for every function, empty where they are not asked", () => {
    const meera = peopleOf(HOUSEHOLD, {}).find(({ name }) => name === "Meera");
    expect(meera?.places.map(({ isComing }) => isComing)).toEqual([null, false]);
  });

  it("leaves out somebody asked to nothing", () => {
    const [rohan] = HOUSEHOLD.guests;
    if (rohan === undefined) throw new Error("No guest");
    const household = { ...HOUSEHOLD, guests: [{ ...rohan, answers: [] }] };
    expect(peopleOf(household, {})).toEqual([]);
  });
});

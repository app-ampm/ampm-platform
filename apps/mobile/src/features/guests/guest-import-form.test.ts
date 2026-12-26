import {
  draftOfImport,
  heldBack,
  LEAVE_OUT,
  planOf,
  withAnyway,
  withChoice,
  withFix,
} from "./guest-import-form";
import { COLUMNS, fileFixture, HALDI_COLUMN, WITH_QUESTIONS } from "./guest-import.test-utils";
import { HALDI_ID, SANGEET_ID } from "./guests.test-utils";

/* What the team says of a family's columns, and the plan it makes (D-360). */

const draft = draftOfImport(fileFixture({ columns: [...COLUMNS, HALDI_COLUMN] }));

describe("the columns", () => {
  it("are what their headers say, but for numbers of papers and what few people read", () => {
    expect(draft.choices).toEqual({
      0: "name",
      1: "phone",
      2: "household",
      3: "dietaryPreference",
      4: LEAVE_OUT,
      5: LEAVE_OUT,
      6: `function:${HALDI_ID}`,
    });
    expect(planOf(draft)).toEqual({
      columns: [
        { index: 0, field: "name" },
        { index: 1, field: "phone" },
        { index: 2, field: "household" },
        { index: 3, field: "dietaryPreference" },
        { index: 6, field: "function", functionId: HALDI_ID },
      ],
      side: "both",
      tier: null,
      blankHousehold: "own",
      functionIds: [],
      fixes: [],
      addAnyway: [],
    });
  });

  it("are each something else: the one that was the same before is left out", () => {
    const moved = withChoice(draft, 2, "phone");
    expect(moved.choices).toMatchObject({ 1: LEAVE_OUT, 2: "phone" });
    const both = withChoice(withChoice(draft, 0, LEAVE_OUT), 1, LEAVE_OUT);
    expect(both.choices).toMatchObject({ 0: LEAVE_OUT, 1: LEAVE_OUT, 5: LEAVE_OUT });
  });

  it("make no plan without the guests' names", () => {
    expect(planOf(withChoice(draft, 0, LEAVE_OUT))).toBeNull();
    expect(planOf(withChoice(draft, 0, "firstName"))).not.toBeNull();
  });

  it("forget what was put right in them once they are something else", () => {
    const fixed = withFix(withFix(draft, { line: 9, column: 3, text: "Veg" }), {
      line: 9,
      column: 1,
      text: "",
    });
    expect(withChoice(fixed, 2, "phone").fixes).toEqual([{ line: 9, column: 3, text: "Veg" }]);
  });
});

it("reads the last thing written for a cell", () => {
  const once = withFix(draft, { line: 9, column: 3, text: "vegie" });
  const twice = withFix(once, { line: 9, column: 3, text: "Veg" });
  expect(planOf(twice)?.fixes).toEqual([{ line: 9, column: 3, text: "Veg" }]);
});

it("adds those who look alike only by their lines, and takes them back", () => {
  const added = withAnyway(withAnyway(draft, [20], true), [7, 20], true);
  expect(planOf(added)?.addAnyway).toEqual([7, 20]);
  expect(withAnyway(added, [20], false).addAnyway).toEqual([7]);
  expect(heldBack(WITH_QUESTIONS)).toBe(1);
});

it("keeps whose guests they are, and what they are asked to, for the next sheet or file", () => {
  const said = { ...draft, side: "groom" as const, tier: "Family", functionIds: [SANGEET_ID] };
  const next = draftOfImport(fileFixture(), withFix(said, { line: 3, column: 0, text: "Ira" }));
  expect(next).toMatchObject({ side: "groom", tier: "Family", functionIds: [SANGEET_ID] });
  expect(next.fixes).toEqual([]);
});

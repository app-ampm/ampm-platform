import { draftOfImport, LEAVE_OUT, withChoice } from "./guest-import-form";
import {
  addedDetail,
  addedTitle,
  columnOptions,
  lookalikeWords,
  lookLines,
  neverTakenWords,
  samplesWords,
} from "./guest-import.format";
import { checkFixture, COLUMNS, fileFixture, WITH_QUESTIONS } from "./guest-import.test-utils";
import { HALDI_ID, SANGEET_ID } from "./guests.test-utils";

/* The words of the import page (Admin-GuestImport, D-360). */

const file = fileFixture();
const draft = draftOfImport(file);
const titles = (...of: Parameters<typeof lookLines>) =>
  lookLines(...of).map(({ title, isSettled }) => `${isSettled ? "ok" : "look"}: ${title}`);

describe("what the file looks like", () => {
  it("says the counts, and the largest household so one that is really several shows", () => {
    const lines = lookLines(file, checkFixture(), draft);
    expect(titles(file, checkFixture(), draft)).toEqual([
      "ok: Names in all 163 rows",
      "ok: 62 households",
      "look: Mobiles for 151 of 163",
    ]);
    expect(lines[1]?.detail).toBe("The largest is Sethi, 6 people.");
    expect(lines[2]?.detail).toBe("We reach the others through their household.");
  });

  it("says what the next step asks", () => {
    expect(titles(file, WITH_QUESTIONS, draft)).toEqual([
      "look: 1 row can’t be added yet",
      "ok: 62 households",
      "look: Mobiles for 151 of 161",
      "look: 2 cells don’t read right",
      "look: 1 looks like people we have",
    ]);
  });

  it("tells somebody twice in the file from somebody on the list", () => {
    const [one] = WITH_QUESTIONS.lookalikes;
    const within = { ...one!, as: { ...one!.as, line: 4 } };
    const check = checkFixture({ lookalikes: [within, { ...within, line: 21 }], leftOut: 2 });
    expect(titles(file, check, draft)).toContain("look: 2 rows look like one before");
    expect(lookalikeWords(one!)).toBe("Same mobile as Meera Rao, Rao, on the list already");
    expect(lookalikeWords(within)).toBe("Same mobile as Meera Rao, Rao, on line 4 of the file");
  });

  it("warns that nobody belongs together without a column that says so", () => {
    const apart = withChoice(draft, 2, LEAVE_OUT);
    const [, households] = lookLines(file, checkFixture({ households: 163 }), apart);
    expect(households).toMatchObject({ isSettled: false, title: "163 households" });
    expect(households?.detail).toMatch(/each guest is on their own/);
  });

  it("counts no households until it is said where people without one belong", () => {
    const check = checkFixture({ blankHouseholds: 44 });
    const households = (of: typeof draft) =>
      lookLines(file, check, of).find(({ key }) => key === "households");
    expect(households(draft)).toMatchObject({
      isSettled: false,
      title: "44 people have no household written",
    });
    expect(households({ ...draft, blankHousehold: "above" })).toMatchObject({
      isSettled: true,
      title: "62 households",
    });
  });

  it("counts no households or mobiles while everybody is held back", () => {
    const none = checkFixture({ guests: 0, households: 0, withPhone: 0, largest: null });
    expect(titles(file, { ...none, householdsNamedAlike: 1 }, draft)).toEqual([
      "ok: Names in all 163 rows",
      "look: 1 household has a name we have",
    ]);
  });
});

it("reads well with one person in the file", () => {
  const one = checkFixture({ guests: 1, households: 1, withPhone: 1 });
  expect(titles({ ...file, people: 1 }, one, draft)).toEqual([
    "ok: A name in the one row",
    "ok: 1 household",
    "ok: Mobiles for 1 of 1",
  ]);
});

it("offers a choice for each function, and none that this person may not write", () => {
  const values = columnOptions(file).map(({ value }) => value);
  expect(values.slice(0, 2)).toEqual([LEAVE_OUT, "name"]);
  expect(values.slice(-2)).toEqual([`function:${HALDI_ID}`, `function:${SANGEET_ID}`]);
  expect(columnOptions({ ...file, fields: ["name"] })).toHaveLength(2);
});

it("shows the first rows of a column, but nothing of one few people may read", () => {
  expect(COLUMNS.map(samplesWords)).toEqual([
    "Kabir Sethi, Ishita Sethi",
    "98100 11223, blank",
    "Sethi, Sethi",
    "Jain, NV",
    "Hidden",
    "Hidden",
  ]);
  expect(samplesWords({ ...COLUMNS[0]!, samples: [null, null] })).toBe("Blank");
});

it.each(["Aadhaar", "Adhar no.", "आधार"])("names Aadhaar for a column called %s", (header) => {
  expect(neverTakenWords(header)).toBe("We never take Aadhaar. This column is left out.");
});

it("says another number of a paper is not taken either", () => {
  expect(neverTakenWords("Passport")).toBe(
    "We never take identity numbers. This column is left out.",
  );
});

it("says what came of it", () => {
  expect(addedTitle({ guests: 1, households: 1, leftOut: 0 })).toBe("1 guest is on the list");
  expect(addedDetail({ guests: 156, households: 62, leftOut: 7 })).toBe(
    "They are in 62 households. 7 people were left out. Nothing has been sent to them.",
  );
});

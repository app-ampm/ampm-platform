import { guestImportPlan, type GuestImportField, type GuestImportPlanInput } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { planImport, type KnownGuest } from "./import-plan.js";

const SANGEET = "0192f3a0-7d3e-7000-8000-000000000001";
const PHERAS = "0192f3a0-7d3e-7000-8000-000000000002";
const OFFERS = {
  tiers: ["VIP", "Family", "Friends"],
  functions: [
    { id: SANGEET, name: "Sangeet", kind: "sangeet", date: "2027-02-10" },
    { id: PHERAS, name: "Pheras", kind: "wedding", date: "2027-02-11" },
  ],
};

/** What the rows of a list add; its headers are what each column is, and its people start on line 2. */
function planned(
  fields: readonly GuestImportField[],
  rows: readonly (readonly string[])[],
  { known = [], ...more }: Partial<GuestImportPlanInput> & { known?: readonly KnownGuest[] } = {},
) {
  const columns = fields.map((field, index) => ({
    index,
    field,
    functionId: field === "function" ? SANGEET : null,
  }));
  const table = {
    columns: fields.map((header, index) => ({ index, header, kind: "plain" as const })),
    rows: rows.map((cells, at) => ({ line: at + 2, cells })),
  };
  return planImport(
    table,
    guestImportPlan.parse({ columns, side: "bride", ...more }),
    OFFERS,
    known,
  );
}

describe("planImport (AC-35.2, D-360)", () => {
  it("puts people of one household together wherever they stand, and others on their own", () => {
    const { households, check } = planned(
      ["name", "household", "phone"],
      [
        ["Kabir Sethi", "Sethi", "98100 11223"],
        ["Anita Rao", "", ""],
        ["Ishita Sethi", " SETHI ", ""],
      ],
    );
    expect(
      households.map(({ name, guests }) => [name, guests.map((one) => one.firstName)]),
    ).toEqual([
      ["Sethi", ["Kabir", "Ishita"]],
      ["Anita Rao", ["Anita"]],
    ]);
    expect(check).toMatchObject({
      households: 2,
      guests: 3,
      leftOut: 0,
      withPhone: 1,
      largest: { name: "Sethi", guests: 2 },
      problemCount: 0,
    });
  });

  it("reads each column as what the team said it is", () => {
    const { households } = planned(
      [
        "household",
        "salutation",
        "firstName",
        "lastName",
        "side",
        "tier",
        "age",
        "whatsappNumber",
        "email",
        "dietaryPreference",
        "allergiesText",
        "accessibilityNeeds",
        "internalNotes",
        "people",
      ],
      [
        [
          "Rao",
          "Dr",
          "Anita",
          "Rao",
          "Boy side",
          "vip",
          "42",
          "98100 11224",
          "Anita@Example.com",
          "Jain",
          "Nuts",
          "Wheelchair",
          "Call after six",
          "4",
        ],
      ],
    );
    expect(households).toEqual([
      {
        name: "Rao",
        side: "groom",
        tier: "VIP",
        maxAdditionalGuests: 3,
        guests: [
          expect.objectContaining({
            salutation: "Dr",
            firstName: "Anita",
            lastName: "Rao",
            ageBand: "adult",
            whatsappNumber: "+919810011224",
            email: "anita@example.com",
            dietaryPreference: "jain",
            allergiesText: "Nuts",
            accessibilityNeeds: "Wheelchair",
            internalNotes: "Call after six",
            functionIds: [],
          }),
        ],
      },
    ]);
  });

  it("asks people to what the file says, and everybody to what the team says", () => {
    const { households, check } = planned(
      ["name", "functions", "function"],
      [
        ["Kabir", "Pheras and sangeet", ""],
        ["Ishita", "", "Yes"],
        ["Rohan", "Reception", "No"],
        ["Meera", "All", ""],
      ],
    );
    const asked = households.map(({ guests }) => guests[0]?.functionIds.toSorted());
    expect(asked).toEqual([[SANGEET, PHERAS], [SANGEET], [], [SANGEET, PHERAS]]);
    expect(check.problems).toEqual([
      expect.objectContaining({
        line: 4,
        column: 1,
        message: "This wedding has no function called “reception”.",
        isLeftOut: false,
      }),
    ]);
    const all = planned(["name"], [["Kabir"]], { functionIds: [PHERAS] });
    expect(all.households[0]?.guests[0]?.functionIds).toEqual([PHERAS]);
  });

  it("adds somebody without what does not read, and says so; nobody without a name", () => {
    const { check } = planned(
      ["name", "phone", "dietaryPreference"],
      [
        ["Kabir Sethi", "98100", "anything"],
        ["", "98100 11224", ""],
      ],
    );
    expect(check).toMatchObject({ guests: 1, leftOut: 1, problemCount: 3 });
    expect(
      check.problems.map(({ line, column, text, isLeftOut }) => [line, column, text, isLeftOut]),
    ).toEqual([
      [2, 1, "98100", false],
      [2, 2, "anything", false],
      [3, 0, "", true],
    ]);
  });

  it("reads what the team put right, and nothing where they emptied it", () => {
    const { households, check } = planned(
      ["name", "phone"],
      [
        ["Kabir", "98100"],
        ["", "98100 11224"],
        ["Ishita", "ask"],
      ],
      {
        fixes: [
          { line: 2, column: 1, text: "98100 11223" },
          { line: 3, column: 0, text: "Rohan Sethi" },
          { line: 4, column: 1, text: "" },
        ],
      },
    );
    expect(check.problems).toEqual([]);
    expect(
      households.flatMap(({ guests }) => guests.map(({ firstName, phone }) => [firstName, phone])),
    ).toEqual([
      ["Kabir", "+919810011223"],
      ["Rohan", "+919810011224"],
      ["Ishita", null],
    ]);
  });

  describe("somebody who looks like a guest on the list", () => {
    const known: readonly KnownGuest[] = [
      {
        name: "Kabir Sethi",
        household: "Sethi",
        phones: ["+919810011223"],
        email: "kabir@example.com",
      },
    ];

    it("is left out until the team adds them all the same, and is merged with nobody", () => {
      const rows = [
        ["K. Sethi", "Sethis of Delhi", "98100 11223", ""],
        ["Kabir S", "K", "", "KABIR@example.com"],
        ["kabir  sethi", "SETHI", "", ""],
        ["Ishita Sethi", "Sethi", "", ""],
      ];
      const fields = ["name", "household", "phone", "email"] as const;
      const { check } = planned(fields, rows, { known });
      expect(
        check.lookalikes.map(({ line, by, as, isAdded }) => [line, by, as.name, as.line, isAdded]),
      ).toEqual([
        [2, "phone", "Kabir Sethi", null, false],
        [3, "email", "Kabir Sethi", null, false],
        [4, "name", "Kabir Sethi", null, false],
      ]);
      expect(check).toMatchObject({ guests: 1, leftOut: 3, householdsNamedAlike: 1 });
      const anyway = planned(fields, rows, { known, addAnyway: [2] });
      expect(anyway.check).toMatchObject({ guests: 2, leftOut: 2 });
      expect(anyway.households.map(({ name }) => name)).toEqual(["Sethis of Delhi", "Sethi"]);
    });

    it("is somebody further up in the file too, but for one phone in one household", () => {
      const { check } = planned(
        ["name", "household", "phone"],
        [
          ["Kabir", "Sethi", "98100 11223"],
          ["Ishita", "Sethi", "98100 11223"],
          ["Rohan", "Rao", "98100 11223"],
          ["Ishita", "Sethi", ""],
        ],
      );
      expect(check.lookalikes.map(({ line, by, as }) => [line, by, as.line])).toEqual([
        [4, "phone", 2],
        [5, "name", 3],
      ]);
    });
  });

  it("keeps a household to fifty people, and what it may add to twenty", () => {
    const many = Array.from({ length: 52 }, (_, at) => [`Guest ${at}`, "Sharma", ""]);
    const { check, households } = planned(
      ["name", "household", "people"],
      [...many, ["Asha", "Rao", "30"]],
    );
    expect(check).toMatchObject({
      guests: 51,
      leftOut: 2,
      largest: { name: "Sharma", guests: 50 },
    });
    expect(check.problems.map(({ line, column, isLeftOut }) => [line, column, isLeftOut])).toEqual([
      [52, 1, true],
      [53, 1, true],
      [54, 2, false],
    ]);
    expect(households[1]).toMatchObject({ name: "Rao", maxAdditionalGuests: 20 });
  });
});

describe("guestImportPlan", () => {
  const columnsOf = (...fields: GuestImportField[]) =>
    fields.map((field, index) => ({ index, field }));
  const isPlan = (columns: unknown) =>
    guestImportPlan.safeParse({ columns, side: "bride" }).success;

  it("needs a name, and each thing of one column only", () => {
    expect(isPlan(columnsOf("name", "phone"))).toBe(true);
    expect(isPlan(columnsOf("phone"))).toBe(false);
    expect(isPlan(columnsOf("name", "phone", "phone"))).toBe(false);
    expect(
      isPlan([
        { index: 0, field: "name" },
        { index: 0, field: "phone" },
      ]),
    ).toBe(false);
  });

  it("takes a column for each function, and none that does not say which", () => {
    const name = { index: 0, field: "name" };
    const sangeet = { index: 1, field: "function", functionId: SANGEET };
    const pheras = { index: 2, field: "function", functionId: PHERAS };
    expect(isPlan([name, sangeet, pheras])).toBe(true);
    expect(isPlan([name, sangeet, { ...sangeet, index: 2 }])).toBe(false);
    expect(isPlan([name, { index: 1, field: "function" }])).toBe(false);
    expect(isPlan([{ ...name, functionId: SANGEET }])).toBe(false);
  });
});

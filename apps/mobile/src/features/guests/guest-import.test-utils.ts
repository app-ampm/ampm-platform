import type { GuestImportCheck, GuestImportColumn, GuestImportFile } from "@ampm/core";

import { HALDI_ID, optionsFixture, WEDDING } from "./guests.test-utils";

/* A family's file as it is read, and what a plan for it would add (TW-58, D-360). Tests only; everybody is made up. */

export const FILE_ID = "018f0000-0000-7000-8000-0000001a0091";
export const IMPORTS = `${WEDDING}/guest-imports`;
export const CHECK = `${IMPORTS}/${FILE_ID}/check`;
export const ADD = `${IMPORTS}/${FILE_ID}/add`;

export const PICKED = {
  file: new Blob(["a workbook"]),
  mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  sizeBytes: 9_000,
  name: "Sethi family list.xlsx",
};

const column = (
  index: number,
  header: string,
  field: NonNullable<GuestImportColumn["suggestion"]>["field"] | null,
  samples: readonly (string | null)[],
): GuestImportColumn => ({
  index,
  header,
  kind: "plain",
  samples: [...samples],
  suggestion: field ? { field, functionId: null } : null,
});

/** The columns of the board: names, mobiles, families, food, Aadhaar and allergies. */
export const COLUMNS: GuestImportColumn[] = [
  column(0, "Naam", "name", ["Kabir Sethi", "Ishita Sethi"]),
  column(1, "Mob no.", "phone", ["98100 11223", null]),
  column(2, "Family", "household", ["Sethi", "Sethi"]),
  column(3, "Veg/NV/Jain", "dietaryPreference", ["Jain", "NV"]),
  { ...column(4, "Aadhaar", null, []), kind: "identity" },
  { ...column(5, "Allergies", null, []), kind: "private" },
];

export const fileFixture = (overrides: Partial<GuestImportFile> = {}): GuestImportFile => ({
  id: FILE_ID,
  people: 163,
  sheets: [{ index: 0, name: "Guests" }],
  sheet: 0,
  columns: COLUMNS,
  fields: [
    "name",
    "firstName",
    "household",
    "phone",
    "dietaryPreference",
    "functions",
    "function",
    "allergiesText",
  ],
  functions: optionsFixture().functions,
  tiers: ["Family", "Friends"],
  ...overrides,
});

/** Everything reads, and nobody looks like anybody. */
export const checkFixture = (overrides: Partial<GuestImportCheck> = {}): GuestImportCheck => ({
  households: 62,
  guests: 163,
  leftOut: 0,
  withPhone: 151,
  largest: { name: "Sethi", guests: 6 },
  blankHouseholds: 0,
  householdsNamedAlike: 0,
  problems: [],
  problemCount: 0,
  lookalikes: [],
  ...overrides,
});

/** A food nobody knows, a row without a name, and somebody who is on the list. */
export const WITH_QUESTIONS = checkFixture({
  guests: 161,
  leftOut: 2,
  problems: [
    {
      line: 9,
      column: 3,
      name: "Ira Sethi",
      text: "vegg",
      message: "Write veg, non-veg, Jain, vegan or eggetarian.",
      isLeftOut: false,
    },
    {
      line: 12,
      column: 0,
      name: null,
      text: "",
      message: "There is no name here. Write one.",
      isLeftOut: true,
    },
  ],
  problemCount: 2,
  lookalikes: [
    {
      line: 20,
      name: "M. Rao",
      household: "Rao family",
      by: "phone",
      as: { name: "Meera Rao", household: "Rao", line: null },
      isAdded: false,
    },
  ],
});

export const HALDI_COLUMN: GuestImportColumn = {
  ...column(6, "Haldi", null, ["Yes", "No"]),
  suggestion: { field: "function", functionId: HALDI_ID },
};

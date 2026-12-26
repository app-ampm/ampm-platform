import { guestImportPlan, type GuestImportBlankHousehold } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { planImport } from "./import-plan.js";

/** What a list of names and households adds. */
function planned(rows: readonly (readonly string[])[], blankHousehold?: GuestImportBlankHousehold) {
  const fields = ["name", "household"] as const;
  const { households, check } = planImport(
    {
      columns: fields.map((header, index) => ({ index, header, kind: "plain" as const })),
      rows: rows.map((cells, at) => ({ line: at + 2, cells })),
    },
    guestImportPlan.parse({
      columns: fields.map((field, index) => ({ index, field })),
      side: "bride",
      blankHousehold,
    }),
    { tiers: [], functions: [] },
    [],
  );
  return {
    households: households.map(({ name, guests }) => [name, guests.length]),
    blank: check.blankHouseholds,
  };
}

const FIRST_ROW_ALONE = [
  ["Anita Rao", ""],
  ["Kabir Sethi", "Sethi"],
  ["Ishita Sethi", ""],
  ["", "Mehta"],
  ["Raj Mehta", ""],
  ["Tara Mehta", ""],
];

describe("a household written on its first row alone (AC-35.2)", () => {
  it("leaves the rows below on their own until the team says they belong to it", () => {
    expect(planned(FIRST_ROW_ALONE)).toEqual({
      households: [
        ["Anita Rao", 1],
        ["Sethi", 1],
        ["Ishita Sethi", 1],
        ["Raj Mehta", 1],
        ["Tara Mehta", 1],
      ],
      blank: 3,
    });
  });

  it("then puts them with it, also where its own row has no guest, and nobody above the first", () => {
    expect(planned(FIRST_ROW_ALONE, "above")).toEqual({
      households: [
        ["Anita Rao", 1],
        ["Sethi", 2],
        ["Mehta", 2],
      ],
      blank: 3,
    });
  });

  it("counts none where every row says it, or none does", () => {
    expect(planned([["Kabir Sethi", "Sethi"]]).blank).toBe(0);
    const nobody = [
      ["Kabir Sethi", ""],
      ["Anita Rao", ""],
    ];
    expect(planned(nobody).blank).toBe(0);
  });
});

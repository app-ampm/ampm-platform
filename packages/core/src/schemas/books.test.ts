import { describe, expect, it } from "vitest";

import { booksQuery } from "./books";

describe("the days of AMPM's books (D-343)", () => {
  it.each([
    ["2026-04-01", "2026-04-01"],
    ["2026-04-01", "2027-03-31"],
    ["2027-04-01", "2028-03-31"], // with a 29 February in it
  ])("takes %s to %s", (from, to) => {
    expect(booksQuery.safeParse({ from, to }).success).toBe(true);
  });

  it.each([
    ["2026-04-02", "2026-04-01", "The last day is the first or later"],
    ["2026-04-01", "2027-04-02", "Choose a year or less"],
  ])("refuses %s to %s", (from, to, message) => {
    expect(booksQuery.safeParse({ from, to }).error?.issues).toMatchObject([
      { path: ["to"], message },
    ]);
  });

  it("wants both ends, and nothing beside them", () => {
    expect(booksQuery.safeParse({ from: "2026-04-01" }).success).toBe(false);
    const more = { from: "2026-04-01", to: "2026-04-30", projectId: "x" };
    expect(booksQuery.safeParse(more).success).toBe(false);
  });
});

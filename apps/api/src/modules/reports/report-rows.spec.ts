import { MAX_REPORT_ROWS } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { capped, pageOf, usual } from "./report-rows.js";

const report = { rows: ["a", "b", "c", "d", "e"], summary: { rows: 5 }, truncated: false };
const page = (cursor: string | undefined, limit: number) =>
  pageOf(report, (row) => row, { cursor, limit });

describe("pageOf", () => {
  it("cuts the rows after the last one read, with the sums of all of them on every page", () => {
    expect(page(undefined, 2)).toEqual({
      ...report,
      rows: undefined,
      items: ["a", "b"],
      nextCursor: "b",
    });
    expect(page("b", 2)).toMatchObject({
      items: ["c", "d"],
      nextCursor: "d",
      summary: { rows: 5 },
    });
    expect(page("d", 2)).toMatchObject({ items: ["e"], nextCursor: null });
    expect(page("c", 2)).toMatchObject({ items: ["d", "e"], nextCursor: null });
  });

  it("ends the list when the row it was to go on from is gone", () => {
    expect(page("z", 2)).toMatchObject({ items: [], nextCursor: null });
  });
});

describe("capped", () => {
  it("says that there were more than a report holds, and leaves those out", () => {
    const rows = Array.from({ length: MAX_REPORT_ROWS + 1 }, (_, index) => index);
    expect(capped(rows).rows).toHaveLength(MAX_REPORT_ROWS);
    expect(capped(rows).truncated).toBe(true);
    expect(capped(rows.slice(1)).truncated).toBe(false);
  });
});

describe("usual", () => {
  it("is the one in the middle, which a single slow one does not move", () => {
    expect(usual([3, 90, 1])).toBe(3);
    expect(usual([4, 1, 2, 3])).toBe(3);
    expect(usual([2, 4])).toBe(3);
    expect(usual([])).toBeNull();
  });
});

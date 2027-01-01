import { cellLayouts as inABrowser } from "./cell-layouts.web";
import { columnWidths, leastWidthOf } from "./column-width";

const COLUMNS = [
  { width: 170, grow: true },
  { width: 225, minWidth: 130 },
  { width: 120 },
  { width: 200, minWidth: 90, holdsControl: () => true },
];

describe("columnWidths", () => {
  it("fills the place, and never asks for more than it", () => {
    for (const room of [620, 660, 700, 715, 900, 1400]) {
      const sum = columnWidths(COLUMNS, room).reduce((total, width) => total + width, 0);
      expect(sum).toBeCloseTo(room);
    }
  });

  it("gives the others their width before the growing one gets any of the rest", () => {
    expect(leastWidthOf(COLUMNS)).toBe(620);
    expect(columnWidths(COLUMNS, 620)).toEqual([170, 130, 120, 200]);
    expect(columnWidths(COLUMNS, 715)).toEqual([170, 225, 120, 200]);
    expect(columnWidths(COLUMNS, 815)).toEqual([270, 225, 120, 200]);
  });

  it("leaves the end of the place empty where no column grows", () => {
    expect(columnWidths([{ width: 200, minWidth: 100 }, { width: 100 }], 500)).toEqual([200, 100]);
  });
});

describe("a browser's own widths", () => {
  it("begin at the least, go up to what a column asks for, and the growing one takes the rest", () => {
    expect(inABrowser(COLUMNS, undefined)).toEqual([
      { flexBasis: 170, flexGrow: 1 },
      { flexBasis: 130, flexGrow: 95_000, maxWidth: 225 },
      { width: 120 },
      { width: 200 },
    ]);
  });
});

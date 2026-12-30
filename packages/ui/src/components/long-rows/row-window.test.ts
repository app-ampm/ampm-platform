import { heightsOf, inGroups, windowAt } from "./row-window";

describe("the rows near the window", () => {
  const heights = [1800, 1800, 1800, 1800];

  it.each([
    ["at the list's top", 0, [0, 1]],
    ["below the window still", 5000, [0, 0]],
    ["in the middle", -3600, [1, 3]],
    ["past its end", -20_000, [3, 3]],
  ])("are found %s", (_, top, [first, last]) => {
    expect(windowAt(heights, top, 800)).toMatchObject({ first, last });
  });

  it("are none of an empty list", () => {
    expect(windowAt([], 0, 800)).toEqual({ first: -1, last: 0, heights: [] });
  });

  it("are taken as tall as those that were measured", () => {
    expect(heightsOf([10, 10, 5], new Map())).toEqual([720, 720, 360]);
    expect(heightsOf([10, 10, 5], new Map([[0, 1000]]))).toEqual([1000, 1000, 500]);
    // A list that got shorter: what stood beyond its end counts for nothing.
    expect(heightsOf([10], new Map([[3, 9000]]))).toEqual([720]);
  });

  it("come in groups of ten", () => {
    const rows = Array.from({ length: 25 }, (_, index) => index);
    expect(inGroups(rows).map(({ length }) => length)).toEqual([10, 10, 5]);
    expect(inGroups([])).toEqual([]);
  });
});

/** Rows drawn, or left out, together. */
export const ROWS_A_GROUP = 10;
/** How tall a row is taken to be until one has been measured: the paper lists' usual one. */
const ROW_HEIGHT = 72;
/** How far beyond the window rows are drawn already, in windows: a quick flick shows no gap. */
const AHEAD = 1.5;

/** The groups that are drawn, the first and the last included, and how tall each is, as measured or as reckoned. */
export interface RowWindow {
  readonly first: number;
  readonly last: number;
  readonly heights: readonly number[];
}

export function inGroups<Row>(rows: readonly Row[]): (readonly Row[])[] {
  const groups: (readonly Row[])[] = [];
  for (let at = 0; at < rows.length; at += ROWS_A_GROUP)
    groups.push(rows.slice(at, at + ROWS_A_GROUP));
  return groups;
}

/** Every group's height: its own once it was drawn, else as many rows as it has of the usual height here. */
export function heightsOf(
  sizes: readonly number[],
  measured: ReadonlyMap<number, number>,
): number[] {
  let rows = 0;
  let tall = 0;
  for (const [index, height] of measured) {
    rows += sizes[index] ?? 0;
    tall += sizes[index] === undefined ? 0 : height;
  }
  const usual = rows > 0 ? tall / rows : ROW_HEIGHT;
  return sizes.map((size, index) => measured.get(index) ?? size * usual);
}

/**
 * The groups near the window, which is `windowHeight` tall, of a list whose top is `top` below the window's own (less
 * than none once it has scrolled past).
 *
 * @example
 * windowAt([1800, 1800, 1800], -4000, 800); // { first: 1, last: 2, … }
 */
export function windowAt(heights: readonly number[], top: number, windowHeight: number): RowWindow {
  const from = -top - windowHeight * AHEAD;
  const to = -top + windowHeight * (1 + AHEAD);
  let above = 0;
  let first = heights.length - 1;
  let last = 0;
  heights.forEach((height, index) => {
    if (above + height > from) first = Math.min(first, index);
    if (above < to) last = index;
    above += height;
  });
  return { first: Math.min(first, last), last, heights };
}

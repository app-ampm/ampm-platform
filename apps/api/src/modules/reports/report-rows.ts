import { MAX_REPORT_ROWS } from "@ampm/core";

/*
 * What every report is made of (D-342): its rows, gathered whole because their sums are of all of them, and then a page
 * of them or a file. AMPM's weddings and what hangs on them are counted in hundreds; past `MAX_REPORT_ROWS` a report
 * stops and says so.
 */

/** A report before it is cut into pages. */
export interface WholeReport<Row, Summary> {
  readonly rows: readonly Row[];
  readonly summary: Summary;
  readonly truncated: boolean;
}

/** One more than a report holds, to tell whether there are more. */
export const ROWS_AND_ONE = MAX_REPORT_ROWS + 1;

/**
 * The rows a report holds, and whether there were more.
 *
 * @example
 * const { rows, truncated } = capped(await this.vendors.on(ids, ROWS_AND_ONE));
 */
export const capped = <T>(rows: readonly T[]): { rows: readonly T[]; truncated: boolean } => ({
  rows: rows.slice(0, MAX_REPORT_ROWS),
  truncated: rows.length > MAX_REPORT_ROWS,
});

interface PageAsk {
  readonly cursor?: string | undefined;
  readonly limit: number;
}

/**
 * One page of a report, from the row after the one last read. A row that is gone since ends the list: the reader asks
 * for the report again.
 *
 * @example
 * return pageOf(report, ({ wedding }) => wedding.id, query);
 */
export function pageOf<Row, Summary>(
  { rows, summary, truncated }: WholeReport<Row, Summary>,
  idOf: (row: Row) => string,
  { cursor, limit }: PageAsk,
) {
  const last = cursor === undefined ? -1 : rows.findIndex((row) => idOf(row) === cursor);
  const isGone = cursor !== undefined && last === -1;
  const items = isGone ? [] : rows.slice(last + 1, last + 1 + limit);
  const end = items.at(-1);
  const hasMore = end !== undefined && last + 1 + limit < rows.length;
  return { summary, items: [...items], nextCursor: hasMore ? idOf(end) : null, truncated };
}

/**
 * What is usual among some figures: as many are above it as below. Unlike an average, one family that took a season to
 * answer does not move it. Null for none.
 *
 * @example
 * usual([1, 2, 30]); // 2
 */
export function usual(figures: readonly number[]): number | null {
  const sorted = [...figures].sort((one, other) => one - other);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle];
  if (upper === undefined) return null;
  const lower = sorted.length % 2 === 0 ? (sorted[middle - 1] ?? upper) : upper;
  return Math.round((lower + upper) / 2);
}

/** How many rows are so. */
export const countWhere = <Row>(rows: readonly Row[], is: (row: Row) => boolean): number =>
  rows.filter(is).length;

/** What some whole numbers come to. */
export const total = <Row>(rows: readonly Row[], of: (row: Row) => number): number =>
  rows.reduce((sum, row) => sum + of(row), 0);

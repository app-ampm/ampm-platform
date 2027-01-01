import type { DataTableColumn } from "./data-table";

const DEFAULT_WIDTH = 140;

/** What a column's width hangs on, whatever its rows hold. */
export type Sized = Pick<DataTableColumn<never>, "width" | "minWidth" | "grow"> & {
  readonly holdsControl?: unknown;
};

/** The width a column asks for; what one that grows can't do without. */
export const askedOf = ({ width = DEFAULT_WIDTH }: Sized): number => width;

/** The least a column can do with. One with a button of its own stands beside its row, where nothing makes it give way. */
export function leastOf(column: Sized): number {
  const width = askedOf(column);
  const { minWidth = width, grow, holdsControl } = column;
  return grow || holdsControl ? width : Math.min(minWidth, width);
}

/** The narrowest place the columns fit in, in points. Under it a table shows its rows as blocks. */
export const leastWidthOf = (columns: readonly Sized[]): number =>
  columns.reduce((sum, column) => sum + leastOf(column), 0);

/**
 * Each column's width in a place `room` wide. Every one begins at its least. What the table has beyond that goes first to
 * the columns that ask for more, all by the same part of it, and once they have their width to the one that grows.
 */
export function columnWidths(columns: readonly Sized[], room: number): readonly number[] {
  const spare = Math.max(0, room - leastWidthOf(columns));
  const asked = columns.reduce((sum, column) => sum + askedOf(column) - leastOf(column), 0);
  const part = asked > 0 ? Math.min(1, spare / asked) : 0;
  const growing = columns.filter(({ grow }) => grow).length;
  const left = growing > 0 ? (spare - asked * part) / growing : 0;
  return columns.map(
    (column) =>
      leastOf(column) + (askedOf(column) - leastOf(column)) * part + (column.grow ? left : 0),
  );
}

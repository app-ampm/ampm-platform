import type { ViewStyle } from "react-native";

import type { DataTableColumn } from "./data-table";

const DEFAULT_WIDTH = 140;

/** How much sooner the others reach the width they ask for than the growing column gets anything to spare. */
const FIRST = 1000;

/** What a column's width hangs on, whatever its rows hold. */
type Sized = Pick<DataTableColumn<never>, "width" | "minWidth" | "grow"> & {
  readonly holdsControl?: unknown;
};

/** The least a column can do with. One with a button of its own stands beside its row, where nothing makes it give way. */
function leastOf({ width = DEFAULT_WIDTH, minWidth = width, grow, holdsControl }: Sized): number {
  return grow || holdsControl ? width : Math.min(minWidth, width);
}

/** The narrowest place the columns fit in, in points. Under it a table shows its rows as blocks. */
export const leastWidthOf = (columns: readonly Sized[]): number =>
  columns.reduce((sum, column) => sum + leastOf(column), 0);

/**
 * How a cell takes its column's width, the same in the header and in every row, so that they line up. It is a layout
 * number, so the one value set through `style` (styling.md allows that for dynamic numbers).
 *
 * Every column begins at its least. What the table has beyond that goes first to the columns that ask for more, all by the
 * same part of it, and once they have their width to the one that grows. Never the other way round, from the width down
 * (`flexShrink`): near the least a phone's or a tablet's layout then leaves the columns as they are, and cuts the last off.
 */
export function cellLayout(column: Sized): ViewStyle {
  const { width = DEFAULT_WIDTH, grow } = column;
  const least = leastOf(column);
  if (grow) return { flexBasis: least, flexGrow: 1 };
  if (least === width) return { width };
  return { flexBasis: least, flexGrow: (width - least) * FIRST, maxWidth: width };
}

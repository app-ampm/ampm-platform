import type { ViewStyle } from "react-native";

import { columnWidths, leastOf, type Sized } from "./column-width";

/**
 * How wide each cell is, the same in the header and in every row, so that they line up: on a phone or tablet the very
 * points, once the table's place has been measured, and until then the least. A browser works them out by itself (see
 * `cell-layouts.web.ts`); a phone's layout can't, as it keeps the first size it ever gave a cell (`flexBasis`), which
 * before the place is known is that of the cell's own words. Each row then had widths of its own.
 */
export const cellLayouts = (
  columns: readonly Sized[],
  room: number | undefined,
): readonly ViewStyle[] =>
  (room === undefined ? columns.map(leastOf) : columnWidths(columns, room)).map((width) => ({
    width,
  }));

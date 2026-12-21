import { useBreakpoint } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

/** From here a table beside a side column, next to the full menu, has room for every column. */
const EVERY_COLUMN_FROM = 1360;

/**
 * Whether a table beside a side column can show every column: at the boards' width, and on a phone, where
 * each row is stacked. Between the two the table folds a column into another instead of running out of
 * its card.
 *
 *   const columns = useRoomForAllColumns() ? ALL_COLUMNS : FEWER_COLUMNS;
 */
export function useRoomForAllColumns(): boolean {
  const { isWide } = useWindowClass();
  const { width } = useBreakpoint();
  return !isWide || width >= EVERY_COLUMN_FROM;
}

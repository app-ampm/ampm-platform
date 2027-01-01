import { View } from "react-native";

import { cn } from "../../lib/cn";

/**
 * A table's words and rules stand in line with what is over it, and a row's light reaches a little past them: the table
 * is that much wider on both sides than its place, and its outer cells stand in by as much again.
 */
export const tableReachStyles = "-mx-3 lg:-mx-3.5";

/** What stands between a cell's words and the cells beside it, and how far a row's light reaches past its words. */
export const tableSideStyles = "px-3 lg:px-3.5";

/**
 * The rule under a row, from the table's first word to its end; over the first row with `isOver`. It is drawn on the
 * line's edge and takes no room (so it is absolute): the light of the row under it stays whole.
 */
export function TableRule({ isOver = false }: { readonly isOver?: boolean | undefined }) {
  return (
    <View
      pointerEvents="none"
      className={cn(
        "absolute inset-x-3 border-b border-subtle lg:inset-x-3.5",
        isOver ? "top-0" : "bottom-0",
      )}
      testID="table-rule"
    />
  );
}

import { useState } from "react";
import type { LayoutChangeEvent } from "react-native";

export interface TableWidth {
  /** The width of the table's lines; undefined until the card has been measured. */
  readonly width: number | undefined;
  readonly onLayout: ((event: LayoutChangeEvent) => void) | undefined;
}

/**
 * How wide a table's lines are on a phone or tablet: the card's width, or its columns' where they need more and
 * the table scrolls. Inside a sideways scroll nothing else bounds a line, so a long name would either run on
 * without wrapping or wrap over the next row, counted as a single line. A browser needs no measuring
 * (`use-table-width.web.ts`). Internal to the DataTable.
 */
export function useTableWidth(columnsWidth: number): TableWidth {
  const [room, setRoom] = useState<number>();
  return {
    width: room === undefined ? undefined : Math.max(room, columnsWidth),
    onLayout: ({ nativeEvent }) => setRoom(nativeEvent.layout.width),
  };
}

import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn } from "../../lib/cn";
import { groupFocusRingInsideStyles, pressableRowStyles } from "../../lib/surface-styles";
import { pagePress, type PressTarget } from "../link/page-press";
import { TableRule } from "./table-rule";

/** Screen readers hear the open row as selected natively, and as the current one on the web. */
const SELECTED_ROW_A11Y = {
  "aria-current": "true",
  accessibilityState: { selected: true },
} as const;

export interface DataTableRowFrameProps {
  readonly children: ReactNode;
  /** The row's own layout: a line of cells (the table) or a stack of facts (a phone). */
  readonly className: string;
  readonly last: boolean;
  readonly selected: boolean;
  /** What a press on the row does; none for a row to read. */
  readonly press: PressTarget | undefined;
  readonly label: string | undefined;
  /**
   * A cell stands beside the press on the same line, so the press grows to be as tall as that cell. It grows
   * from its own height (`grow`, never `flex-1`): a phone counts `flex-1` as none, and the words spill out. The
   * rule under both is the line's.
   */
  readonly isBesideCell?: boolean | undefined;
}

/** The open row's fill: the same under a cell that stands beside the press. */
export const rowBandStyles = ({ selected }: Pick<DataTableRowFrameProps, "selected">): string =>
  cn(selected && "bg-surface-inset");

/**
 * One row of a DataTable, as a table line or a phone's stacked block: the divider under it, and, for
 * the open row, a deeper fill plus a bar at its start (a shape as well as a colour, never colour
 * alone; absolute, so it takes no cell's width). A row that opens something is one pressable named by
 * its label, changing as the pointer passes over it. Internal to the DataTable.
 */
export function DataTableRowFrame({
  children,
  className,
  last,
  selected,
  press,
  label,
  isBesideCell = false,
}: DataTableRowFrameProps) {
  const body = (
    <View
      className={cn(
        className,
        isBesideCell && "grow",
        rowBandStyles({ selected }),
        press && groupFocusRingInsideStyles,
      )}
    >
      {selected ? (
        <View
          className="absolute inset-y-2 left-0 w-1 rounded-full bg-highlight"
          testID="data-table-selected-mark"
        />
      ) : null}
      {children}
      {last || isBesideCell ? null : <TableRule />}
    </View>
  );
  if (!press) return body;
  return (
    <Pressable
      {...pagePress(press)}
      accessibilityLabel={label}
      className={cn("group web:outline-none", isBesideCell && "grow", pressableRowStyles)}
      {...(selected ? SELECTED_ROW_A11Y : {})}
    >
      {body}
    </Pressable>
  );
}

import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import { cn } from "../../lib/cn";
import type { PressTarget } from "../link/page-press";
import { useLayoutAt, type LayoutAt } from "../layout/use-layout-at";
import { leastWidthOf } from "./column-width";
import { DataTableColumns } from "./data-table-columns";
import { DataTableStacked } from "./data-table-stacked";
import { tableReachStyles } from "./table-rule";

export interface DataTableColumn<Row> {
  readonly key: string;
  readonly header: string;
  /** Column width in points; the header and every cell share it so the columns line up. Default 140. */
  readonly width?: number | undefined;
  /**
   * The least its words need: where the table has too little room, its columns give way from `width` down to this,
   * all together. Without it the column keeps its width. Not for a column that grows, whose `width` is its least,
   * nor for one that `holdsControl`.
   */
  readonly minWidth?: number | undefined;
  /**
   * The column that absorbs the spare width on a wide screen (one per table, the primary label), so the
   * table fills its card instead of leaving the right half empty. `width` becomes its minimum.
   */
  readonly grow?: boolean | undefined;
  /** Nearer to the columns beside it, for a mark or a word or two where there are many: 8 at each side, not 14. */
  readonly isClose?: boolean | undefined;
  /** `end` right-aligns the column, for dates, counts and money. */
  readonly align?: "start" | "end" | undefined;
  /** AMPM's own figures, which no client reads: a lock before the heading, and an `InternalFigure` in each cell. */
  readonly internal?: boolean | undefined;
  readonly render: (row: Row) => ReactNode;
  /**
   * For the last column of a table whose rows open something: whether this row's cell holds a button of its
   * own ("Take it"). It then stands beside the row's press instead of inside it, where neither a keyboard nor
   * a screen reader could tell the two apart.
   */
  readonly holdsControl?: ((row: Row) => boolean) | undefined;
}

export interface DataTableProps<Row> {
  readonly columns: readonly DataTableColumn<Row>[];
  readonly rows: readonly Row[];
  readonly keyExtractor: (row: Row) => string;
  readonly onRowPress?: ((row: Row) => void) | undefined;
  /**
   * The page a row opens, in place of `onRowPress`: each row is then a link, a real one in a browser. A
   * row that opens a pop-up instead gives its `onPress` alone, and one that opens nothing (a total) none.
   */
  readonly rowLink?: ((row: Row) => PressTarget | undefined) | undefined;
  readonly rowAccessibilityLabel?: ((row: Row) => string) | undefined;
  /** The open row's key, when a detail beside the table shows it (T12's role in the side column). */
  readonly selectedKey?: string | undefined;
  /**
   * Below this width each row is a stacked block (its name, then label and value per column) rather
   * than a line of cells that runs off a phone's edge. Default `md` (768); `false` keeps the table on
   * every width, for a table of two or three narrow columns that fits a phone.
   */
  readonly stackBelow?: LayoutAt | false | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/** What a press on this row does: it opens its page, does what the caller says, or nothing. */
export function rowPress<Row>(
  row: Row,
  { rowLink, onRowPress }: Pick<DataTableProps<Row>, "rowLink" | "onRowPress">,
): PressTarget | undefined {
  if (rowLink) return rowLink(row);
  return onRowPress ? { onPress: () => onRowPress(row) } : undefined;
}

/**
 * A columnar table for the admin workspace's data-dense screens, on the page or in a Card. Its words and rules begin and
 * end with its place, in line with the title over it; only a row's light reaches a little past them.
 * Every column declares a width so the header and cells line up; mark the primary column `grow` so the table fills the
 * width of its card on a desktop, and give the others the least their words need (`minWidth`), down to which they give
 * way beside a side column or an open menu. Nothing is ever cut off at the side: on a phone (below `stackBelow`, 768 by
 * default), and wherever the table's own place is too narrow for its columns, each row is a block: the first column
 * leads, then the others as label and value, so put the record's name first. Presentational only: data in via `rows`, a
 * tap out via `onRowPress`; loading, empty and error states belong to the caller. Right-align dates, counts and money
 * with `align: "end"`. `selectedKey` marks the row whose detail is open beside the table.
 *
 *   <DataTable columns={columns} rows={page.items} keyExtractor={(e) => e.id} onRowPress={open} />
 *   <DataTable … rowLink={(enquiry) => link(`/enquiries/${enquiry.id}`)} />   // rows that open a page
 *   <DataTable … onRowPress={pick} selectedKey={pickedRole?.id} />
 *   <DataTable … stackBelow={false} />   // two narrow columns that fit a phone
 */
export function DataTable<Row>(props: DataTableProps<Row>) {
  const { stackBelow = "md", className, testID, ...table } = props;
  const isWide = useLayoutAt(stackBelow === false ? "md" : stackBelow);
  const [room, setRoom] = useState<number>();
  const measure = ({ nativeEvent }: LayoutChangeEvent): void => {
    // A page behind another one is 0 wide in a browser, and keeps what it shows.
    if (nativeEvent.layout.width > 0) setRoom(nativeEvent.layout.width);
  };
  const isTooNarrow = !isWide || (room !== undefined && room < leastWidthOf(table.columns));
  return (
    <View className={cn(tableReachStyles, className)} onLayout={measure} testID={testID}>
      {stackBelow !== false && isTooNarrow ? (
        <DataTableStacked {...table} />
      ) : (
        <DataTableColumns {...table} room={room} />
      )}
    </View>
  );
}

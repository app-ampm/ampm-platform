import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

import { cn } from "../../lib/cn";
import type { PressTarget } from "../link/page-press";
import { useLayoutAt, type LayoutAt } from "../layout/use-layout-at";
import { LongRows } from "../long-rows";
import { ColumnHeading } from "./column-heading";
import { DataTableRowFrame, rowBandStyles } from "./data-table-row-frame";
import { DataTableStacked } from "./data-table-stacked";
import { useTableWidth } from "./use-table-width";

export interface DataTableColumn<Row> {
  readonly key: string;
  readonly header: string;
  /** Column width in points; the header and every cell share it so the columns line up. Default 140. */
  readonly width?: number | undefined;
  /**
   * The column that absorbs the spare width on a wide screen (one per table, the primary label), so the
   * table fills its card instead of leaving the right half empty. `width` becomes its minimum, so a
   * narrow screen still scrolls the table sideways rather than crushing it.
   */
  readonly grow?: boolean | undefined;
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

const DEFAULT_WIDTH = 140;

/** What a press on this row does: it opens its page, does what the caller says, or nothing. */
export function rowPress<Row>(
  row: Row,
  { rowLink, onRowPress }: Pick<DataTableProps<Row>, "rowLink" | "onRowPress">,
): PressTarget | undefined {
  if (rowLink) return rowLink(row);
  return onRowPress ? { onPress: () => onRowPress(row) } : undefined;
}

// A column's width is a layout number, so it is the one value set through `style` (styling.md allows
// `style` for dynamic numbers); every other value here is a token class. A growing column takes the spare
// width (`flex-1`) and keeps its width as the floor (`minWidth`); a fixed column is exactly its width.
function cellLayout(column: { width?: number | undefined; grow?: boolean | undefined }): {
  className: string;
  style: { width: number } | { minWidth: number };
} {
  const width = column.width ?? DEFAULT_WIDTH;
  return column.grow
    ? { className: "flex-1", style: { minWidth: width } }
    : { className: "", style: { width } };
}

// The header is a line of muted labels over the first rule, with no fill of its own.
function HeaderRow<Row>({ columns }: { readonly columns: readonly DataTableColumn<Row>[] }) {
  return (
    <View className="w-full flex-row border-b border-subtle">
      {columns.map((column) => {
        const layout = cellLayout(column);
        return (
          <View
            key={column.key}
            style={layout.style}
            className={cn(
              // A name of two words may take two lines: the others stand on the rule beside it.
              "justify-end px-3 pb-3 pt-1 lg:px-3.5",
              layout.className,
              column.align === "end" && "items-end",
            )}
          >
            <ColumnHeading header={column.header} internal={column.internal} />
          </View>
        );
      })}
    </View>
  );
}

interface DataRowProps<Row> {
  readonly row: Row;
  readonly columns: readonly DataTableColumn<Row>[];
  readonly press: PressTarget | undefined;
  readonly label: string | undefined;
  readonly last: boolean;
  readonly selected: boolean;
}

/**
 * One row's cells. The table scrolls, so on the web it is as wide as its longest line: the growing cell's
 * content counts for nothing in that sum (`w-0`) and then fills its column, so a long name wraps instead
 * of pushing the last column out of the card. On a phone or tablet the table's width is measured.
 */
function RowCells<Row>({ row, columns }: Pick<DataRowProps<Row>, "row" | "columns">) {
  return columns.map((column) => {
    const layout = cellLayout(column);
    return (
      <View
        key={column.key}
        style={layout.style}
        className={cn(
          "min-h-13 justify-center px-3 py-3 lg:px-3.5",
          layout.className,
          column.align === "end" && "items-end",
        )}
      >
        {column.grow ? (
          <View className="web:w-0 web:min-w-full">{column.render(row)}</View>
        ) : (
          column.render(row)
        )}
      </View>
    );
  });
}

function DataRow<Row>({ row, columns, ...frame }: DataRowProps<Row>) {
  const last = columns.at(-1);
  if (!last?.holdsControl?.(row)) {
    return (
      <DataTableRowFrame className="w-full flex-row" {...frame}>
        <RowCells row={row} columns={columns} />
      </DataTableRowFrame>
    );
  }
  return (
    <View className="w-full flex-row">
      <View className="flex-1">
        <DataTableRowFrame className="w-full flex-row" isBesideCell {...frame}>
          <RowCells row={row} columns={columns.slice(0, -1)} />
        </DataTableRowFrame>
      </View>
      <View className={cn("justify-center", rowBandStyles(frame))}>
        <RowCells row={row} columns={[last]} />
      </View>
    </View>
  );
}

/** The columns side by side under their header, scrolling sideways when wider than the card. */
function ColumnTable<Row>(props: Omit<DataTableProps<Row>, "stackBelow">) {
  const { columns, rows, keyExtractor, selectedKey } = props;
  const { width, onLayout } = useTableWidth(
    columns.reduce((sum, column) => sum + (column.width ?? DEFAULT_WIDTH), 0),
  );
  return (
    <ScrollView
      horizontal
      onLayout={onLayout}
      showsHorizontalScrollIndicator={false}
      className={cn(props.className)}
      contentContainerClassName="min-w-full"
      testID={props.testID}
    >
      {/* min-w-full, so the table fills the card when the columns are narrower than it, and grows past
          it (scrolling) when they are wider. */}
      <View className="min-w-full" style={width === undefined ? undefined : { width }}>
        <HeaderRow columns={columns} />
        <LongRows
          rows={rows}
          keyExtractor={keyExtractor}
          renderRow={(row, index) => (
            <DataRow
              row={row}
              columns={columns}
              press={rowPress(row, props)}
              label={props.rowAccessibilityLabel?.(row)}
              last={index === rows.length - 1}
              selected={selectedKey !== undefined && keyExtractor(row) === selectedKey}
            />
          )}
        />
      </View>
    </ScrollView>
  );
}

/**
 * A columnar table for the admin workspace's data-dense screens. Put it in a paper Card.
 * Every column declares a fixed width so the header and cells line up; mark the primary column `grow` so
 * the table fills the width of its card on a desktop. On a phone (below `stackBelow`, 768 by default)
 * each row stacks instead of running off the edge: the first column leads, then the others as label
 * and value, so put the record's name first. Presentational only: data in via `rows`, a tap out via
 * `onRowPress`; loading, empty and error states belong to the caller. Right-align dates, counts and money with `align: "end"`.
 * `selectedKey` marks the row whose detail is open beside the table.
 *
 *   <DataTable columns={columns} rows={page.items} keyExtractor={(e) => e.id} onRowPress={open} />
 *   <DataTable … rowLink={(enquiry) => link(`/enquiries/${enquiry.id}`)} />   // rows that open a page
 *   <DataTable … onRowPress={pick} selectedKey={pickedRole?.id} />
 *   <DataTable … stackBelow={false} />   // two narrow columns that fit a phone
 */
export function DataTable<Row>({ stackBelow = "md", ...table }: DataTableProps<Row>) {
  const isWide = useLayoutAt(stackBelow === false ? "md" : stackBelow);
  if (stackBelow !== false && !isWide) {
    return (
      <View className={cn(table.className)} testID={table.testID}>
        <DataTableStacked {...table} />
      </View>
    );
  }
  return <ColumnTable {...table} />;
}

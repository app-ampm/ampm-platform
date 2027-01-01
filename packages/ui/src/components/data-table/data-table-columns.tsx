import { ScrollView, View } from "react-native";

import { cn } from "../../lib/cn";
import type { PressTarget } from "../link/page-press";
import { LongRows } from "../long-rows";
import { ColumnHeading } from "./column-heading";
import { cellLayout, leastWidthOf } from "./column-width";
import { rowPress, type DataTableColumn, type DataTableProps } from "./data-table";
import { DataTableRowFrame, rowBandStyles } from "./data-table-row-frame";
import { linesWidth } from "./lines-width";

/** What stands between a cell's words and the cells beside it. */
const sidesOf = ({ isClose }: { readonly isClose?: boolean | undefined }): string =>
  isClose ? "px-2" : "px-3 lg:px-3.5";

// The header is a line of muted labels over the first rule, with no fill of its own.
function HeaderRow<Row>({ columns }: { readonly columns: readonly DataTableColumn<Row>[] }) {
  return (
    <View className="w-full flex-row border-b border-subtle">
      {columns.map((column) => (
        <View
          key={column.key}
          style={cellLayout(column)}
          className={cn(
            // A name of two words may take two lines: the others stand on the rule beside it.
            "justify-end pb-3 pt-1",
            sidesOf(column),
            column.align === "end" && "items-end",
          )}
        >
          <ColumnHeading header={column.header} internal={column.internal} />
        </View>
      ))}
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

/** One row's cells, each as wide as its column's name over them. */
function RowCells<Row>({ row, columns }: Pick<DataRowProps<Row>, "row" | "columns">) {
  return columns.map((column) => (
    <View
      key={column.key}
      style={cellLayout(column)}
      className={cn(
        "min-h-13 justify-center py-3",
        sidesOf(column),
        column.align === "end" && "items-end",
      )}
    >
      {column.render(row)}
    </View>
  ));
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

export interface DataTableColumnsProps<Row> extends Omit<
  DataTableProps<Row>,
  "stackBelow" | "className" | "testID"
> {
  /** How wide the table's place is; undefined until it is measured. */
  readonly room: number | undefined;
}

/**
 * The columns side by side under their header. They fill their place; where it is narrower than they can do with, as on a
 * phone for a table that keeps its columns there, they scroll sideways. Internal to the DataTable.
 */
export function DataTableColumns<Row>({ room, ...props }: DataTableColumnsProps<Row>) {
  const { columns, rows, keyExtractor, selectedKey } = props;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="min-w-full web:w-full"
      testID="data-table-columns"
    >
      <View className="min-w-full web:w-full" style={linesWidth(leastWidthOf(columns), room)}>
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

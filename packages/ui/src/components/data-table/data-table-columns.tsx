import { ScrollView, View, type ViewStyle } from "react-native";

import { cn } from "../../lib/cn";
import type { PressTarget } from "../link/page-press";
import { LongRows } from "../long-rows";
import { cellLayouts } from "./cell-layouts";
import { ColumnHeading } from "./column-heading";
import { leastWidthOf } from "./column-width";
import { rowPress, type DataTableColumn, type DataTableProps } from "./data-table";
import { DataTableRowFrame, rowBandStyles } from "./data-table-row-frame";
import { linesWidth } from "./lines-width";
import { TableRule, tableSideStyles } from "./table-rule";

/**
 * What stands between each cell's words and the cells beside it. The first and the last keep the whole of it on their
 * outer side, where a row's light reaches past the words.
 */
const sidesOf = (columns: readonly Pick<DataTableColumn<never>, "isClose">[]): readonly string[] =>
  columns.map(({ isClose }, index) =>
    cn(
      tableSideStyles,
      isClose && index > 0 && "pl-2 lg:pl-2",
      isClose && index < columns.length - 1 && "pr-2 lg:pr-2",
    ),
  );

interface LineProps<Row> {
  readonly columns: readonly DataTableColumn<Row>[];
  /** Each column's width, in the columns' order: a layout number, so a style and not a class. */
  readonly layouts: readonly ViewStyle[];
  /** Each column's room at its sides, in the columns' order. */
  readonly sides: readonly string[];
}

// The header is a line of muted labels over the first rule, with no fill of its own.
function HeaderRow<Row>({ columns, layouts, sides }: LineProps<Row>) {
  return (
    <View className="w-full flex-row">
      {columns.map((column, index) => (
        <View
          key={column.key}
          style={layouts[index]}
          className={cn(
            // A name of two words may take two lines: the others stand on the rule beside it.
            "justify-end pb-3 pt-1",
            sides[index],
            column.align === "end" && "items-end",
          )}
        >
          <ColumnHeading header={column.header} internal={column.internal} />
        </View>
      ))}
      <TableRule />
    </View>
  );
}

interface DataRowProps<Row> extends LineProps<Row> {
  readonly row: Row;
  readonly press: PressTarget | undefined;
  readonly label: string | undefined;
  readonly last: boolean;
  readonly selected: boolean;
}

/** One row's cells, each as wide as its column's name over them. */
function RowCells<Row>({ row, columns, layouts, sides }: LineProps<Row> & { readonly row: Row }) {
  return columns.map((column, index) => (
    <View
      key={column.key}
      style={layouts[index]}
      className={cn(
        "min-h-13 justify-center py-3",
        sides[index],
        column.align === "end" && "items-end",
      )}
    >
      {column.render(row)}
    </View>
  ));
}

function DataRow<Row>({ row, columns, layouts, sides, ...frame }: DataRowProps<Row>) {
  const last = columns.at(-1);
  if (!last?.holdsControl?.(row)) {
    return (
      <DataTableRowFrame className="w-full flex-row" {...frame}>
        <RowCells row={row} columns={columns} layouts={layouts} sides={sides} />
      </DataTableRowFrame>
    );
  }
  return (
    <View className="w-full flex-row">
      <View className="flex-1">
        <DataTableRowFrame className="w-full flex-row" isBesideCell {...frame}>
          <RowCells row={row} columns={columns.slice(0, -1)} layouts={layouts} sides={sides} />
        </DataTableRowFrame>
      </View>
      <View className={cn("justify-center", rowBandStyles(frame))}>
        <RowCells row={row} columns={[last]} layouts={layouts.slice(-1)} sides={sides.slice(-1)} />
      </View>
      {frame.last ? null : <TableRule />}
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
  const least = leastWidthOf(columns);
  // Where the columns need more than their place, they scroll and stand at their least.
  const layouts = cellLayouts(columns, room === undefined ? undefined : Math.max(room, least));
  const sides = sidesOf(columns);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="min-w-full web:w-full"
      testID="data-table-columns"
    >
      <View className="min-w-full web:w-full" style={linesWidth(least, room)}>
        <HeaderRow columns={columns} layouts={layouts} sides={sides} />
        <LongRows
          rows={rows}
          keyExtractor={keyExtractor}
          renderRow={(row, index) => (
            <DataRow
              row={row}
              columns={columns}
              layouts={layouts}
              sides={sides}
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

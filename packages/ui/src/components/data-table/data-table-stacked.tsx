import { View } from "react-native";

import { cn } from "../../lib/cn";
import { LongRows } from "../long-rows";
import { ColumnHeading } from "./column-heading";
import { rowPress, type DataTableProps } from "./data-table";
import { DataTableRowFrame, rowBandStyles } from "./data-table-row-frame";

type StackedProps<Row> = Pick<
  DataTableProps<Row>,
  | "columns"
  | "rows"
  | "keyExtractor"
  | "onRowPress"
  | "rowLink"
  | "rowAccessibilityLabel"
  | "selectedKey"
>;

interface StackedRowProps<Row> extends Omit<StackedProps<Row>, "rows" | "keyExtractor"> {
  readonly row: Row;
  readonly last: boolean;
  readonly selected: boolean;
}

function StackedRow<Row>({ row, columns, last, selected, ...open }: StackedRowProps<Row>) {
  // The first column names the row in every table here (a hotel, a role, a setting, an event's time);
  // the growing column is the widest on a desktop, often a value, so it does not choose the lead.
  const [lead, ...rest] = columns;
  const end = rest.at(-1);
  const control = end?.holdsControl?.(row) ? end : undefined;
  const facts = control ? rest.slice(0, -1) : rest;
  const frame = (
    <DataTableRowFrame
      className="gap-1.5 px-1 py-3.5"
      last={last || control !== undefined}
      selected={selected}
      press={rowPress(row, open)}
      label={open.rowAccessibilityLabel?.(row)}
    >
      {lead ? <View className="pl-2">{lead.render(row)}</View> : null}
      {facts.map((column) => (
        <View key={column.key} className="flex-row items-center justify-between gap-3 pl-2">
          <ColumnHeading header={column.header} internal={column.internal} className="shrink-0" />
          <View className="min-w-0 shrink items-end">{column.render(row)}</View>
        </View>
      ))}
    </DataTableRowFrame>
  );
  if (!control) return frame;
  return (
    <View>
      {frame}
      <View className={cn("px-3 pb-3.5", rowBandStyles({ last, selected }))}>
        {control.render(row)}
      </View>
    </View>
  );
}

/**
 * A phone's table: each row a block led by its first column (the record's name, or the event's time),
 * then every other column as a muted label at the left and its value at the right. Nothing runs off
 * the screen's edge, where a sideways-scrolling table showed only its first two columns (audit log,
 * configuration). A cell that holds a button of its own is at the block's foot. Internal to the DataTable.
 */
export function DataTableStacked<Row>({
  rows,
  keyExtractor,
  selectedKey,
  ...row
}: StackedProps<Row>) {
  return (
    <View testID="data-table-stacked">
      <LongRows
        rows={rows}
        keyExtractor={keyExtractor}
        renderRow={(each, index) => (
          <StackedRow
            row={each}
            last={index === rows.length - 1}
            selected={selectedKey !== undefined && keyExtractor(each) === selectedKey}
            {...row}
          />
        )}
      />
    </View>
  );
}

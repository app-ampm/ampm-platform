import type { ReactNode } from "react";
import { View } from "react-native";

import { Row, Text, type DataTableColumn } from "@ampm/ui";

export interface HotelPartCellProps {
  readonly name: string;
  /** What it is like, under its name; "" for nothing. */
  readonly detail?: string | null | undefined;
  readonly testID?: string | undefined;
}

/**
 * What leads a row of one of a hotel's tables: the room, the venue or the rate, and a quiet line on it.
 *
 *   <HotelPartCell name={room.name} detail={roomDetail(room)} />
 */
export function HotelPartCell({ name, detail, testID }: HotelPartCellProps) {
  return (
    <View className="gap-0.5" testID={testID}>
      <Text weight="semibold" tone="primary" className="text-md">
        {name}
      </Text>
      {detail ? (
        <Text tone="muted" className="text-sm">
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

export interface ManagedColumns<Item> {
  /** The first column, which names the row. */
  readonly lead: DataTableColumn<Item>;
  readonly rest: readonly DataTableColumn<Item>[];
  /** A row's Edit and Remove; null for a reader who may do neither. */
  readonly actions: ((item: Item) => ReactNode) | null;
  /** Whether each row is a block, as on a phone. */
  readonly isStacked: boolean;
}

/**
 * The columns of a table whose rows can be changed: their two buttons at the end of the row, or on a phone beside the
 * name, where a column of their own would leave half a block empty.
 *
 *   managedColumns({ lead: ROOM, rest: [COUNT, PRICE], actions: canEdit ? renderActions : null, isStacked })
 */
export function managedColumns<Item>({
  lead,
  rest,
  actions,
  isStacked,
}: ManagedColumns<Item>): DataTableColumn<Item>[] {
  if (!actions) return [lead, ...rest];
  if (!isStacked) {
    return [
      lead,
      ...rest,
      { key: "actions", header: "", width: 124, align: "end", render: actions },
    ];
  }
  const named = (item: Item) => (
    <Row gap={2} align="start" justify="between">
      <View className="min-w-0 flex-1 pt-2.5">{lead.render(item)}</View>
      {actions(item)}
    </Row>
  );
  return [{ ...lead, render: named }, ...rest];
}

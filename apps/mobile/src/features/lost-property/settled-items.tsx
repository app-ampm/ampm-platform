import { View } from "react-native";

import type { DayFunction, LostItem } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { foundWords, itemSummary, settledOn, settledWords } from "./lost-property.format";

const columnsOf = (functions: readonly DayFunction[]): DataTableColumn<LostItem>[] => [
  {
    key: "what",
    header: "What it was",
    grow: true,
    render: ({ what }) => <Text weight="extrabold">{what}</Text>,
  },
  {
    key: "where",
    header: "Found",
    width: 260,
    render: (item) => <Text>{foundWords(item, functions)}</Text>,
  },
  {
    key: "became",
    header: "What became of it",
    width: 300,
    render: (item) => (
      <View>
        <Text weight="bold">{settledWords(item)}</Text>
        <Text tone="muted" className="text-md">
          {settledOn(item)}
        </Text>
      </View>
    ),
  },
];

export interface SettledItemsProps {
  readonly items: readonly LostItem[];
  readonly functions: readonly DayFunction[];
  readonly onOpen: (itemId: string) => void;
}

/**
 * What was given back or went elsewhere, the last first; a press shows all of it.
 *
 *   <SettledItems items={settled} functions={functions} onOpen={open} />
 */
export function SettledItems({ items, functions, onOpen }: SettledItemsProps) {
  if (items.length === 0) return null;
  return (
    <Panel title="Settled" testID="lost-settled">
      <DataTable
        columns={columnsOf(functions)}
        rows={items}
        keyExtractor={({ id }) => id}
        onRowPress={({ id }) => onOpen(id)}
        rowAccessibilityLabel={(item) => itemSummary(item, functions)}
        testID="lost-settled-table"
      />
    </Panel>
  );
}

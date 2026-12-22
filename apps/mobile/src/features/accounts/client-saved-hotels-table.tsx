import { View } from "react-native";

import type { SavedHotelStaffView } from "@ampm/core";
import {
  Avatar,
  Card,
  DataTable,
  Row,
  StatusChip,
  Text,
  type DataTableColumn,
  type PageLink,
} from "@ampm/ui";

import {
  savedHotelDay,
  savedHotelNote,
  savedHotelPlace,
  savedHotelStatusChip,
  savedHotelSummary,
} from "./saved-hotels.format";

function HotelCell({ item }: { readonly item: SavedHotelStaffView }) {
  const chip = savedHotelStatusChip(item.hotel);
  return (
    <View className="items-start gap-1">
      <Text weight="bold" numberOfLines={2}>
        {item.hotel.name}
      </Text>
      <Text tone="muted" numberOfLines={1} className="text-md">
        {savedHotelPlace(item.hotel)}
      </Text>
      {chip ? <StatusChip label={chip.label} tone={chip.tone} size="sm" /> : null}
    </View>
  );
}

// The widths add up to 610, inside the card at 768 beside the folded menu, so a tablet shows the whole
// table without scrolling it sideways; from 1024 the Note column takes the spare width.
const COLUMNS: DataTableColumn<SavedHotelStaffView>[] = [
  {
    key: "client",
    header: "Client",
    width: 190,
    render: (item) => (
      <Row gap={3}>
        <Avatar name={item.account.name} tone="highlight" />
        <Text weight="extrabold" numberOfLines={2} className="min-w-0 flex-1">
          {item.account.name}
        </Text>
      </Row>
    ),
  },
  {
    key: "hotel",
    header: "Hotel",
    width: 170,
    render: (item) => <HotelCell item={item} />,
  },
  {
    key: "note",
    header: "What they wrote",
    width: 120,
    grow: true,
    render: (item) => (
      <Text tone={item.note ? "primary" : "muted"} numberOfLines={3}>
        {savedHotelNote(item.note) ?? "Nothing"}
      </Text>
    ),
  },
  {
    key: "saved",
    header: "Saved",
    width: 130,
    render: (item) => <Text className="tabular-nums">{savedHotelDay(item.savedAt)}</Text>,
  },
];

export interface ClientSavedHotelsTableProps {
  /** The loaded saves across every client, newest first. */
  readonly items: readonly SavedHotelStaffView[];
  /** Opens the client's page, where their whole list sits beside their enquiries. */
  readonly linkTo: (accountId: string) => PageLink;
}

/**
 * Every client's saved hotels on one paper card: who saved it, the hotel and where it is, what they
 * wrote and the day. From 768 a table; below it each row stacks with the client first. A row opens the
 * client's page.
 */
export function ClientSavedHotelsTable({ items, linkTo }: ClientSavedHotelsTableProps) {
  return (
    <Card
      tone="paper"
      padding="none"
      className="px-4 pb-3 pt-4 md:rounded-3xl"
      testID="client-saved-hotels-table"
    >
      <DataTable
        columns={COLUMNS}
        rows={items}
        keyExtractor={(item) => item.id}
        rowLink={(item) => linkTo(item.account.id)}
        rowAccessibilityLabel={(item) => savedHotelSummary(item, true)}
      />
    </Card>
  );
}

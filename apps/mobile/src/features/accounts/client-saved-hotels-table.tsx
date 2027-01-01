import { View } from "react-native";

import type { SavedHotelStaffView } from "@ampm/core";
import { DataTable, Text, useLayoutAt, type DataTableColumn, type PageLink } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";

import {
  savedHotelDay,
  savedHotelNote,
  savedHotelPlace,
  savedHotelStatusChip,
  savedHotelSummary,
} from "./saved-hotels.format";
import { StatusMark } from "@/components/status-mark";

function HotelCell({ item }: { readonly item: SavedHotelStaffView }) {
  const standing = savedHotelStatusChip(item.hotel);
  return (
    <View>
      <Text numberOfLines={2} tone="primary" className="text-md">
        {item.hotel.name}
      </Text>
      <Text className="text-sm">{savedHotelPlace(item.hotel)}</Text>
      {standing ? <StatusMark {...standing} /> : null}
    </View>
  );
}

// The widths add up to 610, inside the page at 768 beside the folded menu, so a tablet shows the whole
// table without scrolling it sideways; the Note column takes the spare width.
const COLUMNS: DataTableColumn<SavedHotelStaffView>[] = [
  {
    key: "client",
    header: "Client",
    width: 140,
    render: (item) => (
      <Text weight="semibold" numberOfLines={2} className="text-md">
        {item.account.name}
      </Text>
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
    width: 135,
    grow: true,
    render: (item) => (
      <Text tone={item.note ? "body" : "muted"} numberOfLines={3} className="text-md">
        {savedHotelNote(item.note) ?? "Nothing"}
      </Text>
    ),
  },
  {
    key: "saved",
    header: "Saved",
    width: 165,
    render: (item) => <Text className="text-md tabular-nums">{savedHotelDay(item.savedAt)}</Text>,
  },
];

/** From 1280 the client and the hotel each stay on one line. */
const ROOMY: Readonly<Record<string, number>> = { client: 220, hotel: 300 };
const ROOMY_COLUMNS = COLUMNS.map((column) => ({
  ...column,
  width: ROOMY[column.key] ?? column.width,
}));

export interface ClientSavedHotelsProps {
  /** The loaded saves across every client, newest first. */
  readonly items: readonly SavedHotelStaffView[];
  /** Opens the client's page, where their whole list sits beside their enquiries. */
  readonly linkTo: (accountId: string) => PageLink;
}

/**
 * Every client's saved hotels as a table on the page, from 768: who saved it, the hotel and where it is, what they
 * wrote and the day. A row opens the client's page.
 */
export function ClientSavedHotelsTable({ items, linkTo }: ClientSavedHotelsProps) {
  const isRoomy = useLayoutAt("xl");
  return (
    <TablePanel testID="client-saved-hotels-table">
      <DataTable
        columns={isRoomy ? ROOMY_COLUMNS : COLUMNS}
        rows={items}
        keyExtractor={(item) => item.id}
        rowLink={(item) => linkTo(item.account.id)}
        rowAccessibilityLabel={(item) => savedHotelSummary(item, true)}
      />
    </TablePanel>
  );
}

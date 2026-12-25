import { useMemo } from "react";
import { View } from "react-native";

import type { GuestListItem } from "@ampm/core";
import { DataTable, Row, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";
import { TableCard } from "@/features/hotels-admin/table-card";

import { GuestFunctionsMarks } from "./guest-functions-marks";
import { guestRowLabel, isPicked, type GuestsListProps } from "./guest-picking";
import { foodWords, guestName, householdLine, SIDE_WORDS } from "./guests.format";
import { replyLook } from "./replies.format";

type Column = DataTableColumn<GuestListItem>;

interface GuestCellProps extends Pick<GuestsListProps, "picking"> {
  readonly guest: GuestListItem;
}

/** The guest, over the household they come with. */
function GuestCell({ guest, picking }: GuestCellProps) {
  return (
    <Row gap={3.5}>
      {picking ? <PickMark isPicked={isPicked(picking, guest.id)} /> : null}
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={2}>
          {guestName(guest)}
        </Text>
        <Text tone="muted" numberOfLines={1} className="text-md">
          {householdLine(guest.household)}
        </Text>
      </View>
    </Row>
  );
}

const SIDE: Column = {
  key: "side",
  header: "Side",
  width: 90,
  render: ({ household }) => <Text>{SIDE_WORDS[household.side].short}</Text>,
};

const GROUP: Column = {
  key: "tier",
  header: "Group",
  width: 130,
  render: ({ household }) => <Text numberOfLines={2}>{household.tier ?? "—"}</Text>,
};

const FOOD: Column = {
  key: "food",
  header: "Food",
  width: 130,
  render: (guest) => <Text>{foodWords(guest) ?? "—"}</Text>,
};

const REPLY: Column = {
  key: "reply",
  header: "Reply",
  width: 170,
  render: ({ invitedTo = [] }) => <StatusChip size="sm" {...replyLook(invitedTo)} />,
};

const functionsColumn = (functions: GuestsListProps["functions"]): Column => ({
  key: "functions",
  header: "Functions",
  width: 180,
  render: ({ invitedTo = [] }) => (
    <GuestFunctionsMarks invitedTo={invitedTo} functions={functions} />
  ),
});

const weddingColumn = (weddingOf: NonNullable<GuestsListProps["weddingOf"]>): Column => ({
  key: "wedding",
  header: "Wedding",
  width: 160,
  render: ({ projectId }) => <Text numberOfLines={2}>{weddingOf(projectId) ?? "—"}</Text>,
});

/** The columns its reader gets: what somebody is asked to and answered, only from a list that says so. */
function columnsFor({ guests, picking, functions, weddingOf }: GuestsListProps): Column[] {
  const saysAsked = guests.some(({ invitedTo }) => invitedTo !== undefined);
  const columns: (Column | false)[] = [
    {
      key: "guest",
      header: "Guest",
      width: 220,
      grow: true,
      render: (guest) => <GuestCell guest={guest} picking={picking} />,
    },
    weddingOf !== undefined && weddingColumn(weddingOf),
    SIDE,
    GROUP,
    saysAsked && functionsColumn(functions),
    saysAsked && REPLY,
    FOOD,
  ];
  return columns.filter((column) => column !== false);
}

/**
 * The guests as a table on one paper card, from 768 (Admin-Guests): who they came with, their side and group, what they
 * are asked to, where their reply stands and what they eat. A row opens the household or, while guests are being picked, picks them.
 *
 *   <GuestsTable guests={page.items} linkTo={linkTo} functions={options.functions} />
 */
export function GuestsTable(props: GuestsListProps) {
  const { guests, linkTo, picking, functions, weddingOf } = props;
  const columns = useMemo(
    () => columnsFor({ guests, linkTo, picking, functions, weddingOf }),
    [guests, linkTo, picking, functions, weddingOf],
  );
  const press = picking
    ? { onRowPress: ({ id }: GuestListItem) => picking.onToggle(id) }
    : { rowLink: linkTo };
  return (
    <TableCard testID="guests-table">
      <DataTable
        columns={columns}
        rows={guests}
        keyExtractor={({ id }) => id}
        {...press}
        rowAccessibilityLabel={(guest) => guestRowLabel(guest, { picking, weddingOf })}
      />
    </TableCard>
  );
}

import { useMemo } from "react";
import { View } from "react-native";

import type { GuestFunction, GuestListItem } from "@ampm/core";
import { DataTable, Row, Stack, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";
import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { FunctionMark, functionsInColumns, MarksLegend } from "./function-marks";
import { GuestFunctions } from "./guest-functions";
import { guestRowLabel, isPicked, type GuestsListProps } from "./guest-picking";
import { foodWords, guestName, householdLine, householdOnSide, SIDE_WORDS } from "./guests.format";
import { replyLook } from "./replies.format";

type Column = DataTableColumn<GuestListItem>;

interface GuestCellProps extends Pick<GuestsListProps, "picking"> {
  readonly guest: GuestListItem;
  /** Under the name: the household, and whose side it is on where that has no column. */
  readonly line: string;
}

/** The guest, over the household they come with. */
function GuestCell({ guest, line, picking }: GuestCellProps) {
  return (
    <Row gap={3.5}>
      {picking ? <PickMark isPicked={isPicked(picking, guest.id)} /> : null}
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
          {guestName(guest)}
        </Text>
        <Text tone="muted" numberOfLines={2} className="text-sm">
          {line}
        </Text>
      </View>
    </Row>
  );
}

/** Whose side, and under it the group AMPM put them in. */
const SIDE: Column = {
  key: "side",
  header: "Side",
  width: 78,
  render: ({ household: { side, tier } }) => (
    <View>
      <Text className="text-md">{SIDE_WORDS[side].short}</Text>
      {tier ? (
        <Text tone="muted" numberOfLines={1} className="text-sm">
          {tier}
        </Text>
      ) : null}
    </View>
  ),
};

const FOOD: Column = {
  key: "food",
  header: "Eats",
  width: 104,
  minWidth: 92,
  isClose: true,
  // Without an answer, a child's age would read as what they eat.
  render: (guest) => (
    <Text tone={guest.dietaryPreference ? "body" : "muted"} className="text-md">
      {guest.dietaryPreference ? foodWords(guest) : "Not known"}
    </Text>
  ),
};

const REPLY: Column = {
  key: "reply",
  header: "Reply",
  width: 122,
  minWidth: 94,
  isClose: true,
  render: ({ invitedTo = [] }) => <StatusMark {...replyLook(invitedTo)} />,
};

/** The functions by name, where there are too many for a column each. */
const functionsColumn = (functions: GuestsListProps["functions"]): Column => ({
  key: "functions",
  header: "Functions",
  width: 180,
  minWidth: 140,
  render: ({ invitedTo = [] }) => <GuestFunctions invitedTo={invitedTo} functions={functions} />,
});

const markColumn = ({ id, name }: GuestFunction): Column => ({
  key: id,
  header: name,
  width: 86,
  minWidth: 74,
  isClose: true,
  render: ({ invitedTo = [] }) => <FunctionMark functionId={id} invitedTo={invitedTo} />,
});

const weddingColumn = (weddingOf: NonNullable<GuestsListProps["weddingOf"]>): Column => ({
  key: "wedding",
  header: "Wedding",
  width: 160,
  minWidth: 120,
  render: ({ projectId }) => (
    <Text numberOfLines={2} className="text-md">
      {weddingOf(projectId) ?? "—"}
    </Text>
  ),
});

interface ColumnsOf extends Omit<GuestsListProps, "linkTo"> {
  /** The functions with a column each; none, and one column names them. */
  readonly marked: readonly GuestFunction[];
  /** Whether every column has room, as at a desk. */
  readonly hasRoom: boolean;
}

/** The columns its reader gets: what somebody is asked to and answered, only from a list that says so. */
function columnsFor(props: ColumnsOf): Column[] {
  const { guests, picking, functions, weddingOf, marked, hasRoom } = props;
  const saysAsked = guests.some(({ invitedTo }) => invitedTo !== undefined);
  const hasMarks = saysAsked && marked.length > 0;
  // A column for each function leaves none for the side, nor does one for the wedding on a tablet: it then stands under the
  // name.
  const hasSide = !hasMarks && (hasRoom || !weddingOf);
  const lineOf = hasSide ? householdLine : householdOnSide;
  const asked = hasMarks ? marked.map(markColumn) : [functionsColumn(functions)];
  return [
    {
      key: "guest",
      header: "Guest",
      // A long surname stays whole, and a table with four functions fits beside the side column of a 1280 window.
      width: 143,
      grow: true,
      isClose: true,
      render: (guest) => (
        <GuestCell guest={guest} line={lineOf(guest.household)} picking={picking} />
      ),
    },
    ...(weddingOf ? [weddingColumn(weddingOf)] : []),
    ...(hasSide ? [SIDE] : []),
    ...(saysAsked ? asked : []),
    FOOD,
    ...(saysAsked ? [REPLY] : []),
  ];
}

/**
 * The guests as a table, from 768 (AGuests): who they came with, their side, a mark for what they answered for each
 * function, what they eat and where their reply stands. A row opens the household or, while guests are being picked,
 * picks them.
 *
 *   <GuestsTable guests={page.items} linkTo={linkTo} functions={options.functions} />
 */
export function GuestsTable(props: GuestsListProps) {
  const { guests, linkTo, picking, functions, weddingOf } = props;
  const hasRoom = useLayoutAt("lg");
  const marked = useMemo(
    () => (hasRoom ? functionsInColumns(functions) : []),
    [hasRoom, functions],
  );
  const columns = useMemo(
    () => columnsFor({ guests, picking, functions, weddingOf, marked, hasRoom }),
    [guests, picking, functions, weddingOf, marked, hasRoom],
  );
  const press = picking
    ? { onRowPress: ({ id }: GuestListItem) => picking.onToggle(id) }
    : { rowLink: linkTo };
  return (
    <Stack gap={4.5}>
      <TablePanel testID="guests-table">
        <DataTable
          columns={columns}
          rows={guests}
          keyExtractor={({ id }) => id}
          {...press}
          rowAccessibilityLabel={(guest) => guestRowLabel(guest, { picking, weddingOf })}
        />
      </TablePanel>
      {marked.length > 0 ? <MarksLegend /> : null}
    </Stack>
  );
}

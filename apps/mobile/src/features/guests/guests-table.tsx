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
  render: (guest) => <Text className="text-md">{foodWords(guest) ?? "—"}</Text>,
};

const REPLY: Column = {
  key: "reply",
  header: "Reply",
  width: 122,
  render: ({ invitedTo = [] }) => <StatusMark {...replyLook(invitedTo)} />,
};

/** The functions by name, where there are too many for a column each. */
const functionsColumn = (functions: GuestsListProps["functions"]): Column => ({
  key: "functions",
  header: "Functions",
  width: 180,
  render: ({ invitedTo = [] }) => <GuestFunctions invitedTo={invitedTo} functions={functions} />,
});

const markColumn = ({ id, name }: GuestFunction): Column => ({
  key: id,
  header: name,
  width: 86,
  render: ({ invitedTo = [] }) => <FunctionMark functionId={id} invitedTo={invitedTo} />,
});

const weddingColumn = (weddingOf: NonNullable<GuestsListProps["weddingOf"]>): Column => ({
  key: "wedding",
  header: "Wedding",
  width: 160,
  render: ({ projectId }) => (
    <Text numberOfLines={2} className="text-md">
      {weddingOf(projectId) ?? "—"}
    </Text>
  ),
});

interface ColumnsOf extends Omit<GuestsListProps, "linkTo"> {
  /** The functions with a column each; none, and one column names them. */
  readonly marked: readonly GuestFunction[];
}

/** The columns its reader gets: what somebody is asked to and answered, only from a list that says so. */
function columnsFor({ guests, picking, functions, weddingOf, marked }: ColumnsOf): Column[] {
  const saysAsked = guests.some(({ invitedTo }) => invitedTo !== undefined);
  // A column for each function leaves none for the side, which then stands under the name.
  const hasMarks = saysAsked && marked.length > 0;
  const lineOf = hasMarks ? householdOnSide : householdLine;
  const asked = hasMarks ? marked.map(markColumn) : [functionsColumn(functions)];
  return [
    {
      key: "guest",
      header: "Guest",
      width: 150,
      grow: true,
      render: (guest) => (
        <GuestCell guest={guest} line={lineOf(guest.household)} picking={picking} />
      ),
    },
    ...(weddingOf ? [weddingColumn(weddingOf)] : []),
    ...(hasMarks ? [] : [SIDE]),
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
    () => columnsFor({ guests, picking, functions, weddingOf, marked }),
    [guests, picking, functions, weddingOf, marked],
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

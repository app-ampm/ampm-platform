import { Pressable, View } from "react-native";

import { shortDayOfWeek, type DayFunction, type WeddingRoster } from "@ampm/core";
import {
  Avatar,
  Button,
  Card,
  DataTable,
  focusRingStyles,
  cn,
  pressableRowStyles,
  Row,
  Stack,
  Text,
  type DataTableColumn,
} from "@ampm/ui";

import type { ShiftTarget } from "./roster-form";
import { rosterRows, type RosterRow } from "./roster.format";
import { ShiftPill } from "./shift-pill";

export interface RosterTableProps {
  readonly roster: WeddingRoster;
  /** Opens a shift, or a new one; left out for whoever only reads. */
  readonly onOpen: ((target: ShiftTarget) => void) | undefined;
  readonly onAdd: () => void;
}

const WHO_WIDTH = 220;
/** Room for "07:00 to 14:00" on one line. */
const TIMES_WIDTH = 180;

function Who({ row }: { readonly row: RosterRow }) {
  return (
    <Row gap={3} align="center">
      <Avatar name={row.person.name} tone="highlight" />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold">{row.person.name}</Text>
        <Text tone={row.isGone ? "alert" : "muted"} className="text-md">
          {row.isGone ? "Isn’t on the wedding any more" : row.roles}
        </Text>
      </View>
    </Row>
  );
}

interface CellProps extends Pick<RosterTableProps, "roster" | "onOpen"> {
  readonly row: RosterRow;
  /** Null for the column of what is at no function. */
  readonly fn: DayFunction | null;
}

/** Nothing for them there: pressed, it puts them on it. */
function Off({ row: { person, isGone }, fn, onOpen }: CellProps) {
  if (!onOpen || !fn || isGone) return <Text tone="muted">Off</Text>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${person.name} is off. Put them on the ${fn.name}`}
      onPress={() => onOpen({ shift: "new", userId: person.id, function: fn })}
      className={cn("min-h-touch w-full justify-center", pressableRowStyles, focusRingStyles)}
      testID={`off-${person.id}-${fn.id}`}
    >
      <Text tone="muted">Off</Text>
    </Pressable>
  );
}

function Times(props: CellProps) {
  const { row, fn, roster, onOpen } = props;
  const { functions } = roster;
  const isHere = (id: string | null) =>
    fn ? id === fn.id : !functions.some((other) => other.id === id);
  const shifts = row.shifts.filter(({ functionId }) => isHere(functionId));
  if (shifts.length === 0) return <Off {...props} />;
  return (
    <Stack gap={1.5} className="w-full">
      {shifts.map((shift) => (
        <ShiftPill
          key={shift.id}
          {...{ shift, fn, functions }}
          onPress={onOpen && (() => onOpen({ shift }))}
        />
      ))}
    </Stack>
  );
}

function columnsOf({ roster, onOpen }: RosterTableProps): DataTableColumn<RosterRow>[] {
  const { functions, shifts } = roster;
  const column = (key: string, header: string, fn: DayFunction | null) => ({
    key,
    header,
    width: TIMES_WIDTH,
    render: (row: RosterRow) => <Times {...{ row, fn, roster, onOpen }} />,
  });
  const isAtNone = shifts.some(({ functionId }) => !functions.some(({ id }) => id === functionId));
  return [
    {
      key: "who",
      header: "Person",
      width: WHO_WIDTH,
      grow: true,
      render: (row) => <Who row={row} />,
    },
    ...functions.map((fn) => {
      const day = shortDayOfWeek(fn.functionDate).slice(0, 3);
      return column(fn.id, `${fn.name}, ${day}`, fn);
    }),
    ...(isAtNone ? [column("none", "At no function", null)] : []),
  ];
}

/**
 * Who is where, as the board has it (Admin-Roster): a line for each person and a column for each function, with their times
 * in its colour. On a phone each person is a block of their own.
 *
 *   <RosterTable roster={roster} onOpen={open} onAdd={add} />
 */
export function RosterTable(props: RosterTableProps) {
  const { roster, onOpen, onAdd } = props;
  return (
    <Card
      tone="paper"
      padding="none"
      className="gap-3 px-4 pb-4 pt-4 md:rounded-3xl md:pb-5"
      testID="roster-table"
    >
      <DataTable
        columns={columnsOf(props)}
        rows={rosterRows(roster)}
        keyExtractor={({ person }) => person.id}
      />
      {onOpen ? (
        <Row className="px-1 md:px-3">
          <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} testID="roster-add">
            Add someone
          </Button>
        </Row>
      ) : null}
    </Card>
  );
}

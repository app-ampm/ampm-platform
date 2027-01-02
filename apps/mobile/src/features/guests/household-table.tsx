import { useMemo } from "react";
import { View } from "react-native";

import type { AttendanceStatus, Guest, GuestFunction, Household } from "@ampm/core";
import { Button, DataTable, Icon, Row, Text, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";

import { functionsInColumns } from "./function-marks";
import { FOOD_WORDS, guestName, guestRoleWords } from "./guests.format";
import { ANSWER_WORDS, answersWords } from "./replies.format";

type Column = DataTableColumn<Guest>;

/** Short, as each stands under the name of its function. */
const SHORT_ANSWER: Readonly<Record<AttendanceStatus, string>> = {
  attending: "Yes",
  not_attending: "No",
  tentative: "Maybe",
  no_response: "Not yet",
};

/** What somebody answered for one function; a dash where they are not asked to it. */
function AnswerCell({ status }: { readonly status: AttendanceStatus | undefined }) {
  const isComing = status === "attending";
  return (
    <Row
      gap={1.5}
      accessible
      accessibilityLabel={status ? ANSWER_WORDS[status] : "Not asked"}
      className="self-start"
    >
      {isComing ? <Icon name="check" size="sm" tone="accent" /> : null}
      <Text
        tone={isComing ? "primary" : "muted"}
        weight={isComing ? "semibold" : undefined}
        className="text-md"
      >
        {status ? SHORT_ANSWER[status] : "—"}
      </Text>
    </Row>
  );
}

/** One person: their name, what they are to the household, and what they asked for. */
export function PersonCell({ guest }: { readonly guest: Guest }) {
  const role = guestRoleWords(guest);
  return (
    <View testID={`person-${guest.id}`}>
      <Text weight="semibold" tone="primary" className="text-md">
        {guestName(guest)}
      </Text>
      {role ? (
        <Text tone="muted" className="text-sm">
          {role}
        </Text>
      ) : null}
      {guest.specialRequests ? (
        <Text tone="muted" className="text-sm">
          {`Asked for: ${guest.specialRequests}`}
        </Text>
      ) : null}
    </View>
  );
}

const WHO: Column = {
  key: "who",
  header: "Name",
  // A long surname stays whole, as in the list of guests.
  width: 143,
  grow: true,
  isClose: true,
  render: (guest) => <PersonCell guest={guest} />,
};

const answerColumn = ({ id, name }: Pick<GuestFunction, "id" | "name">): Column => ({
  key: id,
  header: name,
  width: 88,
  minWidth: 74,
  isClose: true,
  render: ({ invitedTo = [] }) => (
    <AnswerCell status={invitedTo.find(({ functionId }) => functionId === id)?.status} />
  ),
});

/** In words, where there are too many functions for a column each. */
const ALL_ANSWERS: Column = {
  key: "answers",
  header: "Answers",
  width: 260,
  render: ({ invitedTo = [] }) => (
    <Text className="text-md">{answersWords(invitedTo) ?? "Not asked yet"}</Text>
  ),
};

const EATS: Column = {
  key: "eats",
  header: "Eats",
  width: 104,
  minWidth: 92,
  isClose: true,
  render: ({ dietaryPreference }) => (
    <Text tone={dietaryPreference ? "body" : "muted"} className="text-md">
      {dietaryPreference ? FOOD_WORDS[dietaryPreference] : "Not asked"}
    </Text>
  ),
};

const changeColumn = (onChange: (guest: Guest) => void): Column => ({
  key: "change",
  header: "",
  width: 92,
  isClose: true,
  holdsControl: () => true,
  render: (guest) => (
    <Button
      variant="link"
      size="sm"
      className="self-start"
      onPress={() => onChange(guest)}
      accessibilityLabel={`Change ${guestName(guest)}`}
      testID={`person-${guest.id}-change`}
    >
      Change
    </Button>
  ),
});

/** Every function somebody of the household is asked to, in the wedding's order where that is known. */
function functionsOf(
  { guests }: Household,
  known: readonly GuestFunction[],
): readonly Pick<GuestFunction, "id" | "name">[] {
  if (known.length > 0) return known;
  const asked = new Map<string, string>();
  for (const { invitedTo = [] } of guests) {
    for (const { functionId, name } of invitedTo) asked.set(functionId, name);
  }
  return [...asked].map(([id, name]) => ({ id, name }));
}

export interface HouseholdTableProps {
  readonly household: Household;
  /** The wedding's functions; none for whoever may not read them, and the table has those the household is asked to. */
  readonly functions: readonly GuestFunction[];
  /** Opens what can be changed of somebody; left out for a reader. */
  readonly onChange: ((guest: Guest) => void) | undefined;
}

/**
 * Who of a household comes to what (AHouseTeam): a person a row, a function a column, and what they eat. A block for each
 * person on a phone.
 *
 *   <HouseholdTable household={household} functions={options.functions} onChange={open} />
 */
export function HouseholdTable({ household, functions, onChange }: HouseholdTableProps) {
  const columns = useMemo((): readonly Column[] => {
    const saysAsked = household.guests.some(({ invitedTo }) => invitedTo !== undefined);
    const each = functionsInColumns(functionsOf(household, functions)).map(answerColumn);
    const answers = each.length > 0 ? each : [ALL_ANSWERS];
    return [
      WHO,
      ...(saysAsked ? answers : []),
      EATS,
      ...(onChange ? [changeColumn(onChange)] : []),
    ];
  }, [household, functions, onChange]);
  return (
    <TablePanel>
      <DataTable columns={columns} rows={household.guests} keyExtractor={({ id }) => id} />
    </TablePanel>
  );
}

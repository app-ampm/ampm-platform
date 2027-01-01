import { View } from "react-native";

import type { ClientHouseholdDetail } from "@ampm/core";
import { cn, Text, useLargeText, useLayoutAt } from "@ampm/ui";

import {
  answerIn,
  answersLine,
  ANSWER_WORDS,
  askedFunctions,
  type AskedFunction,
} from "./family-guests.format";
import { HouseholdRows } from "./household-part";
import { StatusMark } from "@/components/status-mark";

type People = ClientHouseholdDetail["guests"];

/** More functions than this have no room beside each other in a sheet. */
const MOST_COLUMNS = 4;

const CELL = "min-w-0 flex-1";

function PeopleHeader({ functions }: { readonly functions: readonly AskedFunction[] }) {
  return (
    // Each row under it is read out whole, function by function.
    <View aria-hidden className="flex-row items-end gap-2 pb-2.5">
      {["Name", ...functions.map(({ name }) => name)].map((words, index) => (
        <Text
          key={`${index}-${words}`}
          tone="muted"
          className={cn("text-xs", index === 0 ? "w-28" : CELL)}
        >
          {words}
        </Text>
      ))}
    </View>
  );
}

interface TableProps {
  readonly people: People;
  readonly functions: readonly AskedFunction[];
}

/** Everybody beside every function, as a desk has it (AHousehold). */
function PeopleTable({ people, functions }: TableProps) {
  return (
    <View testID="household-people">
      <PeopleHeader functions={functions} />
      <View role="list" className="border-b border-subtle">
        {people.map((person) => (
          <View
            key={person.id}
            role="listitem"
            accessible
            accessibilityLabel={`${person.name}: ${answersLine(person.answers)}`}
            className="min-h-13 flex-row items-center gap-2 border-t border-subtle py-3"
            testID={`household-row-${person.id}`}
          >
            <Text weight="semibold" tone="primary" className="w-28 text-sm">
              {person.name}
            </Text>
            {functions.map(({ id }) => {
              const reply = answerIn(person.answers, id);
              return (
                <View key={id} className={CELL}>
                  {reply ? <StatusMark {...ANSWER_WORDS[reply]} /> : <Text tone="muted">—</Text>}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

export interface HouseholdPeopleProps {
  readonly people: People;
  /** The wedding's functions, the soonest first: the order the columns stand in. */
  readonly order: readonly string[];
}

/**
 * Who is in a household and what each said (CP-32, AHousehold): every function beside every name where there is room for
 * them, else a sentence under each name (AmHousehold).
 *
 *   <HouseholdPeople people={data.guests} order={functionIds} />
 */
export function HouseholdPeople({ people, order }: HouseholdPeopleProps) {
  const isLargeText = useLargeText();
  const isWide = useLayoutAt("md") && !isLargeText;
  const functions = askedFunctions(people, order);
  if (isWide && functions.length > 0 && functions.length <= MOST_COLUMNS)
    return <PeopleTable people={people} functions={functions} />;
  const rows = people.map(({ id, name, answers }) => ({
    key: id,
    title: name,
    line: answersLine(answers),
  }));
  return <HouseholdRows rows={rows} />;
}

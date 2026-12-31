import { useState } from "react";

import { dayOfWeek } from "@ampm/core";
import { Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { SearchField } from "@/components/search-field";
import { peopleWords } from "@/features/guests/guests.format";
import { countOf } from "@/features/travel/travel.format";
import { useHeldOrder } from "@/lib/use-held-order";

import { ArrivalRow } from "./arrival-row";
import { isExpectedNow, matches, type Arriving } from "./arriving";

const idOf = ({ journey }: Arriving): string => journey.id;

/** From so many homes on, finding one by its name is quicker than looking for it. */
const SEARCH_FROM = 8;

export interface ArrivalsListProps {
  readonly projectId: string;
  readonly date: string;
  readonly arriving: readonly Arriving[];
  /** Whether they may say who is here. */
  readonly canMark: boolean;
  readonly today: string;
  readonly now: Date;
  readonly onOpen: (journeyId: string) => void;
}

function Rows({ arriving, canMark, today, now, ...rest }: Omit<ArrivalsListProps, "date">) {
  const isDue = (each: Arriving): boolean => canMark && isExpectedNow(each, today, now);
  const nextId = arriving.find(isDue)?.journey.id;
  if (arriving.length === 0) {
    return <Text className="text-md">Nobody by that name comes this day.</Text>;
  }
  return (
    <RowList>
      {arriving.map((each) => (
        <ArrivalRow
          key={each.journey.id}
          arriving={each}
          canMark={isDue(each)}
          isNext={each.journey.id === nextId}
          {...rest}
        />
      ))}
    </RowList>
  );
}

/**
 * Everybody who comes on one day (ATravel, ACheckIn): a row for each household, those still to come first. Give it the day
 * as its key.
 *
 *   <ArrivalsList {...{ projectId, date, arriving, canMark, today, now }} onOpen={open} key={date} />
 */
export function ArrivalsList({ date, arriving, ...rest }: ArrivalsListProps) {
  const [words, setWords] = useState("");
  const inPlace = useHeldOrder(arriving, rest.now, idOf);
  const count = countOf(arriving.map(({ journey }) => journey));
  return (
    <Section
      title={dayOfWeek(date)}
      trailing={
        <Text tone="muted" className="text-md">
          {peopleWords(count)}
        </Text>
      }
      testID="arrivals-list"
    >
      {arriving.length < SEARCH_FROM && words === "" ? null : (
        <SearchField
          label="Find a guest or household"
          onSearch={setWords}
          testID="arrivals-search"
        />
      )}
      <Rows arriving={inPlace.filter((each) => matches(each, words))} {...rest} />
    </Section>
  );
}

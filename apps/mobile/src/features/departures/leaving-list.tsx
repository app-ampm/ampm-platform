import { useState } from "react";

import { dayOfWeek } from "@ampm/core";
import { ShareBar, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { SearchField } from "@/components/search-field";
import { peopleWords } from "@/features/guests/guests.format";
import { useHeldOrder } from "@/lib/use-held-order";

import { dayParts } from "./departures.format";
import { matches, type Leaving } from "./leaving";
import { LeavingRow } from "./leaving-row";

/** From so many homes on, finding one by its name is quicker than looking for it. */
const SEARCH_FROM = 8;

const idOf = ({ key }: Leaving): string => key;

export interface LeavingListProps {
  readonly projectId: string;
  readonly date: string;
  readonly leaving: readonly Leaving[];
  /** Whether they may say who has left. */
  readonly canMark: boolean;
  readonly today: string;
  readonly now: Date;
  readonly onOpen: (key: string) => void;
}

type RowsProps = Pick<LeavingListProps, "projectId" | "leaving" | "onOpen"> & {
  readonly canMark: boolean;
};

function Rows({ leaving, canMark, ...rest }: RowsProps) {
  const isDue = ({ here }: Leaving): boolean => canMark && here.length > 0;
  const nextKey = leaving.find(isDue)?.key;
  if (leaving.length === 0) return <Text tone="muted">Nobody by that name goes this day.</Text>;
  return (
    <RowList>
      {leaving.map((each) => (
        <LeavingRow
          key={each.key}
          leaving={each}
          canMark={isDue(each)}
          isNext={each.key === nextKey}
          {...rest}
        />
      ))}
    </RowList>
  );
}

/**
 * Everybody who goes home on one day: how many have left and are still here, then a row for each household, those still
 * here first. Give it the day as its key.
 *
 *   <LeavingList {...{ projectId, date, leaving, canMark, today, now }} onOpen={open} key={date} />
 */
export function LeavingList(props: LeavingListProps) {
  const { projectId, date, leaving, canMark, today, now, onOpen } = props;
  const [words, setWords] = useState("");
  const inPlace = useHeldOrder(leaving, now, idOf);
  const count = leaving.flatMap(({ home }) => home.people).length;
  return (
    <Panel
      title={dayOfWeek(date)}
      trailing={
        <Text tone="muted" weight="semibold">
          {peopleWords(count)}
        </Text>
      }
      testID="departures-list"
    >
      <Stack gap={4}>
        <ShareBar parts={dayParts(leaving)} hasShortWords testID="departures-bar" />
        {leaving.length < SEARCH_FROM && words === "" ? null : (
          <SearchField
            label="Find a guest, household or room"
            onSearch={setWords}
            testID="departures-search"
          />
        )}
        <Rows
          {...{ projectId, onOpen }}
          leaving={inPlace.filter((each) => matches(each, words))}
          canMark={canMark && date <= today}
        />
      </Stack>
    </Panel>
  );
}

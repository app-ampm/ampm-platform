import { useState } from "react";

import type { CheckInHome, FunctionCheckIns } from "@ampm/core";
import { EmptyState, FilterChip, LoadMore, Row, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { householdsWords } from "@/features/guests/guests.format";

import { homesNamed, homesOn, toComeCount, type DoorList } from "./check-ins.format";
import { HomeAtDoor } from "./home-at-door";

/** As many as a phone draws without a wait; more come at a press. */
const SHOWN_AT_ONCE = 20;

const NOBODY: Readonly<Record<DoorList, { readonly title: string; readonly description: string }>> =
  {
    "to-come": {
      title: "Nobody is left to come",
      description: "Everybody who said yes is in. Look somebody else up by name.",
    },
    in: { title: "Nobody is in yet", description: "Whoever you check in stands here." },
    everyone: {
      title: "Nobody is on the guest list yet",
      description: "Guests stand here once they are on the wedding’s list.",
    },
  };
const NOBODY_NAMED = {
  title: "Nobody like that is on the list",
  description: "Try part of a name.",
};

interface ListChipsProps {
  readonly entry: FunctionCheckIns;
  readonly value: DoorList;
  readonly onChange: (list: DoorList) => void;
}

/** Which households stand there, with how many people that is. */
function ListChips({ entry, value, onChange }: ListChipsProps) {
  const lists: readonly { readonly list: DoorList; readonly label: string }[] = [
    { list: "to-come", label: `Still to come, ${toComeCount(entry)}` },
    { list: "in", label: `In, ${entry.inside.length}` },
    { list: "everyone", label: "All" },
  ];
  return (
    <Row gap={2} wrap testID="check-in-list">
      {lists.map(({ list, label }) => (
        <FilterChip
          key={list}
          label={label}
          selected={list === value}
          onPress={() => onChange(list)}
          // The pill keeps its 44; what a thumb has to find is 56.
          className="py-1.5 md:py-0"
          testID={`check-in-list-${list}`}
        />
      ))}
    </Row>
  );
}

export interface HomesAtDoorProps {
  readonly projectId: string;
  readonly homes: readonly CheckInHome[];
  readonly entry: FunctionCheckIns;
  readonly canMark: boolean;
}

interface ShownHomesProps extends HomesAtDoorProps {
  readonly nobody: { readonly title: string; readonly description: string };
}

/** A page of them at a time: a wedding has hundreds. Another list, or another search, starts it anew. */
function ShownHomes({ projectId, homes, entry, canMark, nobody }: ShownHomesProps) {
  const [shown, setShown] = useState(SHOWN_AT_ONCE);
  if (homes.length === 0) {
    return <EmptyState icon="users" {...nobody} testID="check-in-nobody" />;
  }
  const hasMore = homes.length > shown;
  return (
    <Stack gap={4}>
      <RowList>
        {homes.slice(0, shown).map((home) => (
          <HomeAtDoor
            key={home.id}
            {...{ projectId, home, entry, canMark }}
            isOnly={homes.length === 1}
          />
        ))}
      </RowList>
      {hasMore ? (
        <Text tone="muted" className="text-sm">
          {`${shown} of ${householdsWords(homes.length)} shown`}
        </Text>
      ) : null}
      <LoadMore
        hasMore={hasMore}
        loading={false}
        onLoadMore={() => setShown(shown + SHOWN_AT_ONCE)}
        className="min-h-14"
        testID="check-in-more"
      />
    </Stack>
  );
}

export interface DoorHomesProps extends HomesAtDoorProps {
  /** What is looked for; "" shows one of the lists. */
  readonly words: string;
  readonly list: DoorList;
  readonly onList: (list: DoorList) => void;
}

/**
 * The households at the door: by name over everybody of the wedding, or those still to come, those in, and all of them
 * (TW-50, D-422). It looks through what the phone has, so it finds them without a signal.
 *
 *   <HomesAtDoor {...{ projectId, homes, entry, words, list }} onList={setList} canMark />
 */
export function HomesAtDoor({ words, list, onList, ...rest }: DoorHomesProps) {
  const { homes, entry } = rest;
  const isSearch = words !== "";
  const found = isSearch ? homesNamed(homes, words) : homesOn(list, homes, entry);
  return (
    <Stack gap={4.5}>
      {isSearch ? (
        <Text tone="muted" className="text-md">
          {`${householdsWords(found.length)} of everybody on the list`}
        </Text>
      ) : (
        <ListChips entry={entry} value={list} onChange={onList} />
      )}
      <ShownHomes
        key={isSearch ? words : list}
        {...rest}
        homes={found}
        nobody={isSearch ? NOBODY_NAMED : NOBODY[list]}
      />
    </Stack>
  );
}

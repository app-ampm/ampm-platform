import { useState } from "react";

import type { CheckInHome, FunctionCheckIns } from "@ampm/core";
import { EmptyState, LoadMore, SegmentedControl, Stack, Text } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { householdsWords } from "@/features/guests/guests.format";

import { homesNamed, homesOn, type DoorList } from "./check-ins.format";
import { HomeAtDoor } from "./home-at-door";

/** As many as a phone draws without a wait; more come at a press. */
const SHOWN_AT_ONCE = 20;

const LISTS: readonly { readonly value: DoorList; readonly label: string }[] = [
  { value: "to-come", label: "To come" },
  { value: "in", label: "In" },
  { value: "everyone", label: "Everyone" },
];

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
  return (
    <Stack gap={3}>
      {homes.slice(0, shown).map((home) => (
        <HomeAtDoor
          key={home.id}
          {...{ projectId, home, entry, canMark }}
          isOnly={homes.length === 1}
        />
      ))}
      <LoadMore
        hasMore={homes.length > shown}
        loading={false}
        onLoadMore={() => setShown(shown + SHOWN_AT_ONCE)}
        testID="check-in-more"
      />
    </Stack>
  );
}

/**
 * The households at the door: by name over everybody of the wedding, or those still to come, those in, and all of them
 * (TW-50, D-422). It looks through what the phone has, so it finds them without a signal.
 *
 *   <HomesAtDoor {...{ projectId, homes, entry }} canMark />
 */
export function HomesAtDoor(props: HomesAtDoorProps) {
  const { homes, entry } = props;
  const [words, setWords] = useState("");
  const [list, setList] = useState<DoorList>("to-come");
  const isSearch = words !== "";
  const found = isSearch ? homesNamed(homes, words) : homesOn(list, homes, entry);
  const nobody = isSearch
    ? { title: "Nobody like that is on the list", description: "Try part of a name." }
    : NOBODY[list];
  return (
    <Stack gap={3.5} className="lg:flex-1">
      <SearchField
        label="Find a guest"
        hint="Name or family"
        onSearch={setWords}
        testID="check-in-search"
      />
      {isSearch ? (
        <Text tone="muted">{`${householdsWords(found.length)} of everybody on the list`}</Text>
      ) : (
        <SegmentedControl
          accessibilityLabel="Which guests"
          options={LISTS}
          value={list}
          onChange={(value) => setList(LISTS.find((each) => each.value === value)?.value ?? list)}
          testID="check-in-list"
        />
      )}
      <ShownHomes key={isSearch ? words : list} {...props} homes={found} nobody={nobody} />
    </Stack>
  );
}

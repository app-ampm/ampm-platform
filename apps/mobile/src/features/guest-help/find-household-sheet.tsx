import { useState } from "react";

import { useGuests } from "@ampm/api-client";
import type { GuestListItem } from "@ampm/core";
import { ListItem, QueryErrorState, Sheet, Skeleton, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { SearchField } from "@/components/search-field";
import { guestName } from "@/features/guests/guests.format";

import { likeWords } from "./guest-help.format";
import type { HouseholdChoice } from "./household-pick";

/** As many as are read through on one sheet; more words find the rest. */
const RESULTS = 20;
/** Fewer letters than this are in half the names. */
const SEARCH_FROM = 2;

interface FindProps {
  readonly projectId: string;
  readonly onClose: () => void;
  readonly onFound: (household: HouseholdChoice) => void;
}

/** Each household once, with the first of its people the words found. */
function householdsOf(guests: readonly GuestListItem[]): readonly HouseholdChoice[] {
  const households = new Map<string, HouseholdChoice>();
  for (const guest of guests) {
    const { id, name, side, guests: people } = guest.household;
    if (households.has(id)) continue;
    households.set(id, { id, name, detail: likeWords({ guest: guestName(guest), people, side }) });
  }
  return [...households.values()];
}

type FoundProps = FindProps & { readonly search: string };

function Found({ projectId, search, onClose, onFound }: FoundProps) {
  const guests = useGuests({ projectId, search, limit: RESULTS }, { keepPreviousData: true });
  if (guests.isError) return <QueryErrorState error={guests.error} onRetry={guests.refetch} />;
  if (guests.isPending) return <Skeleton className="h-24 w-full" />;
  if (guests.items.length === 0) return <Text>Nobody on the list by that name or number.</Text>;
  return (
    <RowList>
      {householdsOf(guests.items).map((household) => (
        <ListItem
          key={household.id}
          tone="plain"
          title={household.name}
          subtitle={household.detail}
          onPress={() => {
            onFound(household);
            onClose();
          }}
          testID={`help-found-${household.id}`}
        />
      ))}
    </RowList>
  );
}

function FindBody(props: FindProps) {
  const [search, setSearch] = useState("");
  return (
    <Stack gap={4}>
      <SearchField label="Name or mobile" onSearch={setSearch} autoFocus testID="help-find" />
      {search.length >= SEARCH_FROM ? <Found {...props} search={search} /> : null}
    </Stack>
  );
}

/**
 * Finds a household by the name or number of anybody in it.
 *
 *   <FindHouseholdSheet open={isLooking} onClose={close} projectId={projectId} onFound={choose} />
 */
export function FindHouseholdSheet({ open, ...props }: FindProps & { readonly open: boolean }) {
  return (
    <Sheet
      open={open}
      onClose={props.onClose}
      title="Find their household"
      testID="help-find-sheet"
    >
      {open ? <FindBody {...props} /> : null}
    </Sheet>
  );
}

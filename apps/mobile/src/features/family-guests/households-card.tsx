import { useCallback, useState } from "react";

import { useClientHouseholds } from "@ampm/api-client";
import type { ClientHousehold } from "@ampm/core";
import {
  DataTable,
  LoadMore,
  SectionError,
  SegmentedControl,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  type DataTableColumn,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { SearchField } from "@/components/search-field";
import { NeedsSignal } from "@/features/day-phone/needs-signal";
import { useIsCutOff } from "@/features/day-phone/use-is-cut-off";
import { SIDE_WORDS } from "@/features/guests/guests.format";

import {
  householdSpoken,
  noHouseholds,
  REPLY_CHIPS,
  REPLY_PICKS,
  type ReplyPick,
} from "./family-guests.format";
import { HouseholdSheet } from "./household-sheet";

const COLUMNS: readonly DataTableColumn<ClientHousehold>[] = [
  {
    key: "household",
    header: "Household",
    width: 116,
    grow: true,
    render: ({ name, side }) => (
      <Stack gap={0}>
        <Text weight="extrabold">{name}</Text>
        <Text tone="muted" className="text-md">
          {SIDE_WORDS[side].long}
        </Text>
      </Stack>
    ),
  },
  { key: "people", header: "People", width: 76, render: ({ people }) => <Text>{people}</Text> },
  {
    key: "reply",
    header: "Reply",
    width: 124,
    render: ({ reply }) => <StatusChip {...REPLY_CHIPS[reply]} size="sm" />,
  },
];

interface HouseholdRowsProps {
  readonly households: ReturnType<typeof useClientHouseholds>;
  /** What stands there when there is none. */
  readonly none: string;
  readonly onOpen: (household: ClientHousehold) => void;
}

function HouseholdRows({ households, none, onOpen }: HouseholdRowsProps) {
  const { items, isPending, isError, error, refetch } = households;
  if (isError) return <SectionError title="Your households" error={error} onRetry={refetch} />;
  if (isPending) return <Skeleton className="h-64 w-full" testID="households-loading" />;
  if (items.length === 0) return <Text tone="muted">{none}</Text>;
  return (
    <>
      <DataTable
        // Three narrow columns, which a phone has room for.
        stackBelow={false}
        columns={COLUMNS}
        rows={items}
        keyExtractor={({ id }) => id}
        onRowPress={onOpen}
        rowAccessibilityLabel={householdSpoken}
        className="-mx-3 lg:-mx-3.5"
        testID="households"
      />
      <LoadMore
        hasMore={households.hasMore}
        loading={households.isLoadingMore}
        failed={households.loadMoreError}
        onLoadMore={households.loadMore}
        label="Show more households"
        testID="households-more"
      />
    </>
  );
}

/**
 * Every household invited to the wedding, and where it stands (CP-31, Portal-Guests); each opens on who is in it and what
 * they said (CP-32).
 *
 *   <HouseholdsCard projectId={wedding.id} />
 */
export function HouseholdsCard({ projectId }: { readonly projectId: string }) {
  const [search, setSearch] = useState("");
  const [pick, setPick] = useState<ReplyPick>("all");
  const [opened, setOpened] = useState<ClientHousehold | null>(null);
  const households = useClientHouseholds(projectId, {
    ...(search ? { search } : {}),
    ...(pick === "all" ? {} : { reply: pick }),
  });
  const onPick = useCallback((value: string) => {
    const found = REPLY_PICKS.find((each) => each.value === value);
    if (found) setPick(found.value);
  }, []);
  // Who is in each is never kept on a phone (D-417).
  const isMissing = useIsCutOff() && households.items.length === 0;
  if (isMissing) return <NeedsSignal>Who is in each household needs a signal.</NeedsSignal>;
  return (
    <Panel title="Households" testID="households-card">
      <SearchField label="Search households" hint="A family or a name" onSearch={setSearch} />
      <SegmentedControl
        fullWidth
        accessibilityLabel="Which households"
        options={REPLY_PICKS}
        value={pick}
        onChange={onPick}
        testID="households-reply"
      />
      <HouseholdRows households={households} none={noHouseholds(search, pick)} onOpen={setOpened} />
      <HouseholdSheet projectId={projectId} household={opened} onClose={() => setOpened(null)} />
    </Panel>
  );
}

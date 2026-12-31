import { useState } from "react";

import { useClientHouseholds } from "@ampm/api-client";
import type { ClientHousehold } from "@ampm/core";
import {
  FilterChip,
  Icon,
  ListItem,
  LoadMore,
  Row,
  Section,
  SectionError,
  Skeleton,
  Text,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { SearchField } from "@/components/search-field";
import { NeedsSignal } from "@/features/day-phone/needs-signal";
import { useIsCutOff } from "@/features/day-phone/use-is-cut-off";

import {
  householdLine,
  householdSpoken,
  noHouseholds,
  REPLY_CHIPS,
  REPLY_PICKS,
  type ReplyPick,
} from "./family-guests.format";
import { HouseholdSheet } from "./household-sheet";
import { StatusMark } from "@/components/status-mark";

interface HouseholdRowProps {
  readonly household: ClientHousehold;
  readonly onOpen: (household: ClientHousehold) => void;
}

function HouseholdRow({ household, onOpen }: HouseholdRowProps) {
  return (
    <ListItem
      tone="plain"
      title={household.name}
      titleLines={2}
      subtitle={householdLine(household)}
      trailing={
        <Row gap={4} align="center">
          <StatusMark {...REPLY_CHIPS[household.reply]} />
          <Icon name="arrow-right" size="sm" tone="accent" />
        </Row>
      }
      onPress={() => onOpen(household)}
      accessibilityLabel={householdSpoken(household)}
      testID={`household-${household.id}`}
    />
  );
}

interface HouseholdRowsProps {
  readonly households: ReturnType<typeof useClientHouseholds>;
  /** What stands there when there is none. */
  readonly none: string;
  readonly onOpen: (household: ClientHousehold) => void;
}

function HouseholdRows({ households, none, onOpen }: HouseholdRowsProps) {
  const { items, isPending, isError, error, refetch } = households;
  if (isError) return <SectionError title="Your households" error={error} onRetry={refetch} />;
  if (isPending) return <Skeleton className="h-64 w-full rounded-md" testID="households-loading" />;
  if (items.length === 0) return <Text tone="muted">{none}</Text>;
  return (
    <>
      <RowList>
        {items.map((household) => (
          <HouseholdRow key={household.id} household={household} onOpen={onOpen} />
        ))}
      </RowList>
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

interface PicksProps {
  readonly pick: ReplyPick;
  readonly onPick: (pick: ReplyPick) => void;
}

const Picks = ({ pick, onPick }: PicksProps) => (
  <Row gap={2} wrap role="group" aria-label="Which households" testID="households-reply">
    {REPLY_PICKS.map(({ value, label }) => (
      <FilterChip
        key={value}
        label={label}
        selected={value === pick}
        onPress={() => onPick(value)}
        testID={`households-reply-${value}`}
      />
    ))}
  </Row>
);

/**
 * Every household invited to the wedding, and where it stands (CP-31, AGuestList); each opens on who is in it and what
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
  // Who is in each is never kept on a phone (D-417).
  const isMissing = useIsCutOff() && households.items.length === 0;
  if (isMissing) return <NeedsSignal>Who is in each household needs a signal.</NeedsSignal>;
  return (
    <Section title="Your households" titleClassName="lg:text-3xl" testID="households-card">
      <SearchField label="Search households" hint="A family or a name" onSearch={setSearch} />
      <Picks pick={pick} onPick={setPick} />
      <HouseholdRows households={households} none={noHouseholds(search, pick)} onOpen={setOpened} />
      <HouseholdSheet projectId={projectId} household={opened} onClose={() => setOpened(null)} />
    </Section>
  );
}

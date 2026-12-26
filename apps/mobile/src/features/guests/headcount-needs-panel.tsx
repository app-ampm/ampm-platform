import { useHeadcountNeeds } from "@ampm/api-client";
import type { ComingGuestNeeds, FunctionHeadcount } from "@ampm/core";
import { ListItem, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";
import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { householdHref, needsWords } from "./guests.format";
import { comingToWords, needsWhoWords } from "./headcount.format";

export interface HeadcountNeedsPanelProps {
  readonly projectId: string;
  readonly functions: readonly FunctionHeadcount[];
}

interface NeedsListProps extends HeadcountNeedsPanelProps {
  readonly guests: readonly ComingGuestNeeds[];
}

function NeedsList({ projectId, functions, guests }: NeedsListProps) {
  const link = usePageLink();
  return (
    <Panel title="Allergies and needs" testID="headcount-needs">
      <Text tone="muted" className="text-md">
        Only of those who come. Few of the team read this. Clients never do.
      </Text>
      {guests.length === 0 ? (
        <Text>Nobody who comes has told us of any.</Text>
      ) : (
        <RowList>
          {guests.map((guest, index) => (
            <ListItem
              key={guest.guestId}
              tone="plain"
              title={needsWords(guest) ?? ""}
              titleLines={3}
              subtitle={needsWhoWords(guest)}
              meta={comingToWords(guest, functions)}
              {...link(householdHref(projectId, guest.household.id))}
              className={index === 0 ? "border-t-0" : undefined}
              testID={`headcount-need-${guest.guestId}`}
            />
          ))}
        </RowList>
      )}
    </Panel>
  );
}

/**
 * What those who come are allergic to, and what helps them get about, for the kitchen and the venue (SENSITIVE-GUEST,
 * AC-10.7): drawn, and asked for, only for whoever may read it.
 *
 *   {needs.canRead ? <HeadcountNeedsPanel projectId={id} functions={headcount.functions} /> : null}
 */
export function HeadcountNeedsPanel({ projectId, functions }: HeadcountNeedsPanelProps) {
  const needs = useHeadcountNeeds(projectId);
  return (
    <PartGate title="Allergies and needs" query={needs} testID="headcount-needs">
      {({ guests }) => <NeedsList projectId={projectId} functions={functions} guests={guests} />}
    </PartGate>
  );
}

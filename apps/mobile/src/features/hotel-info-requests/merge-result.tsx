import { useHotelMedia, useStaffHotel } from "@ampm/api-client";
import type { HotelMergeSummary } from "@ampm/core";
import { Button, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { ReadinessLines } from "../hotels-admin/readiness-lines";
import { activationChecklist } from "./merge-checklist";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";

const COPY = MERGE_REVIEW_COPY.result;

/** The activation checklist of a hotel the merge created, read from its record and its photos. */
function ActivationChecklist({ summary }: { readonly summary: HotelMergeSummary }) {
  const hotel = useStaffHotel(summary.hotelId);
  const media = useHotelMedia(summary.hotelId);
  if (hotel.isPending || media.isPending) {
    return <Skeleton className="h-32 w-full rounded-md" testID="merge-checklist-loading" />;
  }
  if (!hotel.data) return null;
  const lines = activationChecklist(hotel.data, media.data?.items ?? [], summary);
  return (
    <Stack gap={2} testID="merge-checklist">
      <Stack gap={0}>
        <Text variant="subheading" aria-level={3}>
          {COPY.checklistTitle}
        </Text>
        <Text tone="muted" className="text-sm">
          {COPY.checklistHelp}
        </Text>
      </Stack>
      <ReadinessLines lines={lines} testID="merge-checklist" />
    </Stack>
  );
}

export interface MergeResultProps {
  readonly summary: HotelMergeSummary;
}

/**
 * What a merge did (plan §4.6 "Then"), on the page's ivory card: new hotel or updated record, how many fields, contacts and
 * documents it wrote, a way to the hotel, and for a new draft hotel the activation checklist that must be
 * done before it is switched on.
 *
 *   {merged ? <MergeResult summary={merged} /> : null}
 */
export function MergeResult({ summary }: MergeResultProps) {
  const link = usePageLink();
  const contacts = summary.contactsCreated + summary.contactsUpdated;
  return (
    <Panel title={COPY.title} tone="ivory" className="gap-5" testID="merge-result">
      <Stack gap={1}>
        <Text>{summary.isNewHotel ? COPY.newHotel : COPY.existingHotel}</Text>
        <Text tone="muted" className="text-md tabular-nums">
          {COPY.counts(summary.fields.length, contacts, summary.documentsAdopted)}
        </Text>
        <Text tone="muted" className="text-md tabular-nums" testID="merge-result-rows">
          {COPY.rowCounts(summary)}
        </Text>
      </Stack>
      {summary.isNewHotel ? <ActivationChecklist summary={summary} /> : null}
      <Button
        size="lg"
        fullWidth
        {...link({
          pathname: "/hotels-admin/[hotelId]",
          params: { hotelId: summary.hotelId },
        })}
        testID="merge-open-hotel"
      >
        {COPY.openHotel}
      </Button>
    </Panel>
  );
}

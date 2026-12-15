import { useRouter } from "expo-router";

import { useHotelMedia, useStaffHotel } from "@ampm/api-client";
import type { HotelMergeSummary } from "@ampm/core";
import { Button, Card, Icon, Row, Skeleton, Stack, Text } from "@ampm/ui";

import { activationChecklist } from "./merge-checklist";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";

const COPY = MERGE_REVIEW_COPY.result;

/** The activation checklist of a hotel the merge created, read from its record and its photos. */
function ActivationChecklist({ summary }: { readonly summary: HotelMergeSummary }) {
  const hotel = useStaffHotel(summary.hotelId);
  const media = useHotelMedia(summary.hotelId);
  if (hotel.isPending || media.isPending) {
    return <Skeleton className="h-32 w-full" testID="merge-checklist-loading" />;
  }
  if (!hotel.data) return null;
  const lines = activationChecklist(hotel.data, media.data?.items ?? [], summary);
  return (
    <Stack gap={2} testID="merge-checklist">
      <Text variant="label">{COPY.checklistTitle}</Text>
      <Text variant="caption" tone="muted">
        {COPY.checklistHelp}
      </Text>
      {lines.map((line) => (
        <Row key={line.key} gap={2} align="center" testID={`merge-checklist-${line.key}`}>
          <Icon
            name={line.isDone ? "check-circle" : "alert-circle"}
            size="sm"
            label={line.isDone ? "Done" : "To do"}
          />
          <Text variant="bodySmall" tone={line.isDone ? "muted" : "body"}>
            {line.label}
          </Text>
        </Row>
      ))}
    </Stack>
  );
}

export interface MergeResultProps {
  readonly summary: HotelMergeSummary;
}

/**
 * What a merge did (plan §4.6 "Then"): new hotel or updated record, how many fields, contacts and
 * documents it wrote, a way to the hotel, and for a new draft hotel the activation checklist that must be
 * done before it is switched on.
 *
 *   {merged ? <MergeResult summary={merged} /> : <MergeReview … />}
 */
export function MergeResult({ summary }: MergeResultProps) {
  const router = useRouter();
  const contacts = summary.contactsCreated + summary.contactsUpdated;
  return (
    <Card padding="md" testID="merge-result">
      <Stack gap={4}>
        <Stack gap={1}>
          <Text variant="heading">{COPY.title}</Text>
          <Text variant="body" tone="body">
            {summary.isNewHotel ? COPY.newHotel : COPY.existingHotel}
          </Text>
          <Text variant="data" tone="muted">
            {COPY.counts(summary.fields.length, contacts, summary.documentsAdopted)}
          </Text>
          <Text variant="data" tone="muted" testID="merge-result-rows">
            {COPY.rowCounts(summary)}
          </Text>
        </Stack>
        {summary.isNewHotel ? <ActivationChecklist summary={summary} /> : null}
        <Button
          variant="secondary"
          icon="arrow-right"
          onPress={() =>
            router.push({
              pathname: "/hotels-admin/[hotelId]",
              params: { hotelId: summary.hotelId },
            })
          }
          testID="merge-open-hotel"
        >
          {COPY.openHotel}
        </Button>
      </Stack>
    </Card>
  );
}

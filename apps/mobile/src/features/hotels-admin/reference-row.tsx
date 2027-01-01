import type { WeddingReferenceView } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { ReferenceActions } from "./reference-actions";
import {
  referenceConsentChip,
  referenceGuests,
  referenceTitle,
  referenceVisibilityChip,
} from "./references.format";
import { RowActions } from "./row-actions";

export interface ReferenceRowProps {
  readonly hotelId: string;
  readonly reference: WeddingReferenceView;
  readonly canUpdate: boolean;
  readonly canDelete: boolean;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
}

/**
 * One past wedding at the hotel, a ruled row on the page: its year and guests, whether clients see it and whether the couple's
 * consent is on file (in words, never colour alone), what clients read, then the consent and visibility
 * actions.
 */
export function ReferenceRow(props: ReferenceRowProps) {
  const { hotelId, reference, canUpdate, canDelete, onEdit, onDelete } = props;
  const title = referenceTitle(reference);
  const visibility = referenceVisibilityChip(reference);
  const consent = referenceConsentChip(reference);
  return (
    <Stack gap={1} className="border-t border-subtle py-4" testID={`reference-${reference.id}`}>
      <Row gap={3} align="start" justify="between">
        <Stack gap={1} className="flex-1">
          <Text weight="semibold" tone="primary">
            {title}
          </Text>
          <Text tone="muted" className="text-sm">
            {referenceGuests(reference)}
          </Text>
        </Stack>
        <RowActions
          editLabel={`Edit the ${title}`}
          deleteLabel={`Remove the ${title}`}
          onEdit={canUpdate ? onEdit : undefined}
          onDelete={canDelete ? onDelete : undefined}
          testID={`reference-${reference.id}`}
        />
      </Row>
      {/* Their own full-width row, so a phone keeps both on one line beside nothing else. */}
      <Row align="center" wrap className="gap-x-4.5 gap-y-1">
        <StatusMark label={visibility.label} tone={visibility.tone} />
        <StatusMark label={consent.label} tone={consent.tone} />
      </Row>
      {reference.descriptionClient ? (
        <Text numberOfLines={3} className="pt-1 text-md">
          {reference.descriptionClient}
        </Text>
      ) : null}
      <ReferenceActions hotelId={hotelId} reference={reference} canUpdate={canUpdate} />
    </Stack>
  );
}

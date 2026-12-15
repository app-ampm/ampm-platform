import { useState } from "react";

import type { HotelInfoRequestSubmissionContributor } from "@ampm/core";
import { Button, Card, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { RemoveContributorConfirm } from "./remove-contributor-confirm";

/** One contributor: their name and designation, whether their mobile was checked, and Remove. */
function ContributorRow({
  contributor,
  canRemove,
  onRemove,
}: {
  readonly contributor: HotelInfoRequestSubmissionContributor;
  readonly canRemove: boolean;
  readonly onRemove: (contributor: HotelInfoRequestSubmissionContributor) => void;
}) {
  return (
    <Row gap={3} justify="between" wrap testID="review-contributor">
      <Stack gap={1}>
        <Text variant="bodySmall">{contributor.fullName}</Text>
        <Text variant="label" tone="muted">
          {contributor.designation}
        </Text>
      </Stack>
      <Row gap={2} wrap>
        <StatusChip
          label={contributor.mobileChecked ? "Mobile checked" : "Mobile not checked"}
          tone={contributor.mobileChecked ? "success" : "warning"}
          size="sm"
        />
        {canRemove ? (
          <Button
            variant="ghost"
            size="sm"
            icon="trash"
            onPress={() => onRemove(contributor)}
            testID="review-remove-contributor"
          >
            Remove
          </Button>
        ) : null}
      </Row>
    </Row>
  );
}

export interface ReviewContributorsProps {
  readonly requestId: string;
  readonly contributors: readonly HotelInfoRequestSubmissionContributor[];
  /** Whether the request's status still lets a contributor be removed (canRemoveContributor). */
  readonly canRemove: boolean;
}

/**
 * The people who filled in the request (plan §4.6, TW-100; RESTRICTED-CONTACT, so a holder of the update
 * key only): each with their designation and whether their mobile was checked by SMS, and Remove where
 * the status allows it. Nothing shows while the request has no contributors.
 *
 *   <ReviewContributors requestId={request.id} contributors={submission.contributors} canRemove={canRemove} />
 */
export function ReviewContributors({
  requestId,
  contributors,
  canRemove,
}: ReviewContributorsProps) {
  const [removing, setRemoving] = useState<HotelInfoRequestSubmissionContributor | null>(null);
  if (contributors.length === 0) return null;
  return (
    <Card tone="flat" testID="review-contributors">
      <Stack gap={3}>
        <Text variant="heading">People</Text>
        <Stack gap={3}>
          {contributors.map((contributor) => (
            <ContributorRow
              key={contributor.id}
              contributor={contributor}
              canRemove={canRemove}
              onRemove={setRemoving}
            />
          ))}
        </Stack>
      </Stack>
      <RemoveContributorConfirm
        open={removing !== null}
        requestId={requestId}
        contributor={removing}
        onClose={() => setRemoving(null)}
      />
    </Card>
  );
}

import { useState } from "react";

import type { HotelInfoRequestSubmissionContributor } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { RemoveContributorConfirm } from "./remove-contributor-confirm";

/** One contributor: name, designation, whether they asked to be removed, their mobile's check, and Remove. */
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
    <Row gap={3} justify="between" align="center" wrap testID="review-contributor">
      <Stack gap={0}>
        <Text weight="extrabold">{contributor.fullName}</Text>
        <Text tone="muted" className="text-md">
          {contributor.designation}
        </Text>
      </Stack>
      <Row gap={1.5} align="center" wrap className="shrink">
        {contributor.removalRequestedAt ? (
          <StatusChip label="Asked to be removed" tone="danger" />
        ) : null}
        <StatusChip
          label={contributor.mobileChecked ? "Mobile checked" : "Mobile not checked"}
          tone={contributor.mobileChecked ? "success" : "warning"}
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
 * key only): each with their designation, whether they asked for their details to be removed (D-279) and
 * whether their mobile was checked by SMS, and Remove where the status allows it. Nothing shows while the request has no contributors.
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
    <Panel title="Who filled it in" testID="review-contributors">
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
      <RemoveContributorConfirm
        open={removing !== null}
        requestId={requestId}
        contributor={removing}
        onClose={() => setRemoving(null)}
      />
    </Panel>
  );
}

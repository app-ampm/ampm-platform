import { useState } from "react";

import type { HotelInfoRequestFullView, HotelInfoRequestSubmissionContributor } from "@ampm/core";
import { Button, Callout, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ReissueSheet } from "./reissue-sheet";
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

/** Somebody just removed, and which of the form's links they have. */
interface Removed {
  readonly name: string;
  readonly link: number;
}

/** After a removal: the link that person has goes on opening the form until a new one is made, so that is offered. */
function NewLinkOffer({
  request,
  removed,
}: {
  readonly request: HotelInfoRequestFullView;
  readonly removed: Removed | null;
}) {
  const [isOpen, setOpen] = useState(false);
  const stillHolds = removed !== null && removed.link === request.tokenGeneration;
  return (
    <>
      {stillHolds ? (
        <Callout
          kind="warning"
          title={`${removed.name} still has the link`}
          action={{ label: "Make a new link", onPress: () => setOpen(true) }}
          testID="review-new-link-offer"
        >
          It opens the form for whoever holds it. A new link ends the old one. Send the new one to
          the people who still need it.
        </Callout>
      ) : null}
      <ReissueSheet open={isOpen} request={request} onClose={() => setOpen(false)} />
    </>
  );
}

export interface ReviewContributorsProps {
  readonly request: HotelInfoRequestFullView;
  readonly contributors: readonly HotelInfoRequestSubmissionContributor[];
  /** Whether the request's status still lets a contributor be removed (canRemoveContributor). */
  readonly canRemove: boolean;
}

/**
 * The people who filled in the request (plan §4.6, TW-100; RESTRICTED-CONTACT, so a holder of the update
 * key only): each with their designation, whether they asked for their details to be removed (D-279) and
 * whether their mobile was checked by SMS, and Remove where the status allows it. Nothing shows while the request has no
 * contributors and nobody was just removed.
 *
 *   <ReviewContributors request={request} contributors={submission.contributors} canRemove={canRemove} />
 */
export function ReviewContributors({ request, contributors, canRemove }: ReviewContributorsProps) {
  const [removing, setRemoving] = useState<HotelInfoRequestSubmissionContributor | null>(null);
  const [removed, setRemoved] = useState<Removed | null>(null);
  if (contributors.length === 0 && removed === null) return null;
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
        <NewLinkOffer request={request} removed={removed} />
      </Stack>
      <RemoveContributorConfirm
        open={removing !== null}
        requestId={request.id}
        contributor={removing}
        onClose={() => setRemoving(null)}
        onRemoved={({ fullName }) => {
          setRemoving(null);
          setRemoved({ name: fullName, link: request.tokenGeneration });
        }}
      />
    </Panel>
  );
}

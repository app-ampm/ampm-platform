import { useState } from "react";

import type { DocumentAccessLinkView } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { downloadsLabel, formatMoment, linkChip } from "./documents-admin.format";

export interface DocumentLinkRowProps {
  readonly link: DocumentAccessLinkView;
  readonly revoking: boolean;
  readonly onRevoke: (linkId: string) => void;
}

function RevokeActions({ link, revoking, onRevoke }: DocumentLinkRowProps) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button
        variant="secondary"
        size="sm"
        onPress={() => setConfirming(true)}
        accessibilityLabel={`Close the link made on ${formatMoment(link.createdAt)}`}
        testID={`link-revoke-${link.id}`}
      >
        Close this link
      </Button>
    );
  }
  return (
    <Row gap={2.5} wrap>
      <Button variant="secondary" size="sm" onPress={() => setConfirming(false)}>
        Keep it open
      </Button>
      <Button
        variant="destructive"
        size="sm"
        loading={revoking}
        onPress={() => onRevoke(link.id)}
        testID={`link-revoke-confirm-${link.id}`}
      >
        Close it now
      </Button>
    </Row>
  );
}

/**
 * One link to a file: where it stands, when it was made and runs out, and how often it was opened. One
 * still open can be closed, after a second press; the next try through it is then refused.
 *
 *   <DocumentLinkRow link={link} revoking={false} onRevoke={close} />
 */
export function DocumentLinkRow(props: DocumentLinkRowProps) {
  const { link } = props;
  const chip = linkChip(link.status);
  return (
    <Stack
      gap={2}
      align="start"
      className="rounded-lg bg-surface-inset p-4"
      testID={`link-${link.id}`}
    >
      <Row gap={2} align="center" wrap>
        <StatusChip label={chip.label} tone={chip.tone} size="sm" />
        <Text tone="muted">{downloadsLabel(link)}</Text>
      </Row>
      <Text>
        {`Made on ${formatMoment(link.createdAt)}. ${
          link.revokedAt
            ? `Closed on ${formatMoment(link.revokedAt)}.`
            : `${link.status === "active" ? "It runs" : "It ran"} out on ${formatMoment(link.expiresAt)}.`
        }`}
      </Text>
      {link.status === "active" ? <RevokeActions {...props} /> : null}
    </Stack>
  );
}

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
        accessibilityLabel={`Revoke the link made ${formatMoment(link.createdAt)}`}
        testID={`link-revoke-${link.id}`}
      >
        Revoke
      </Button>
    );
  }
  return (
    <Row gap={2} wrap>
      <Button variant="ghost" size="sm" onPress={() => setConfirming(false)}>
        Keep it
      </Button>
      <Button
        variant="destructive"
        size="sm"
        loading={revoking}
        onPress={() => onRevoke(link.id)}
        testID={`link-revoke-confirm-${link.id}`}
      >
        Revoke now
      </Button>
    </Row>
  );
}

/**
 * One access link to a file: where it stands, when it was made and runs out, and its downloads. A link
 * still open can be revoked, after a second tap; the next fetch through it is then refused.
 */
export function DocumentLinkRow(props: DocumentLinkRowProps) {
  const { link } = props;
  const chip = linkChip(link.status);
  return (
    <Stack gap={2} className="rounded bg-surface-inset p-3" testID={`link-${link.id}`}>
      <Row gap={2} align="center" wrap>
        <StatusChip label={chip.label} tone={chip.tone} size="sm" />
        <Text variant="bodySmall" tone="muted">
          {downloadsLabel(link)}
        </Text>
      </Row>
      <Text variant="data" tone="body">
        {`Made ${formatMoment(link.createdAt)} · ${
          link.revokedAt
            ? `revoked ${formatMoment(link.revokedAt)}`
            : `runs out ${formatMoment(link.expiresAt)}`
        }`}
      </Text>
      {link.status === "active" ? <RevokeActions {...props} /> : null}
    </Stack>
  );
}

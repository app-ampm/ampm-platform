import { useState } from "react";

import { useShareVendorContact } from "@ampm/api-client";
import type { VendorContact, VendorOptionItem } from "@ampm/core";
import { Button, Callout, ConfirmSheet, Row, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface ShareContactProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
  readonly contact: VendorContact;
  /** Keep AMPM's vendor contacts, and so say who sees one. */
  readonly canShare: boolean;
}

/** What the family would see, line by line: nothing is shared that wasn't read here first. */
function WhatTheyWouldSee({ contact }: Pick<ShareContactProps, "contact">) {
  const lines = [contact.contactName, contact.phone, contact.email].filter((line) => line !== null);
  return (
    <Callout kind="info" title="The family would see">
      {lines.join(", ")}
    </Callout>
  );
}

interface AskProps extends Omit<ShareContactProps, "canShare"> {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Asks before a family is given a vendor's phone number, or stops seeing it. */
function ShareContactSheet({ projectId, option, contact, isOpen, onClose }: AskProps) {
  const share = useShareVendorContact(projectId, option.id);
  const change = useSheetChange(onClose);
  const { name } = option.vendor;
  const isShared = option.isContactShared;
  const submit = (): void => {
    if (share.isPending) return;
    change(share, { isShared: !isShared }, () => ({
      title: isShared ? `The family no longer sees whom to ring` : `The family can ring ${name}`,
      tone: "success",
    }));
  };
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title={isShared ? "Stop showing it?" : `Let the family ring ${name}?`}
      description={
        isShared
          ? "It goes from the family’s page. They may have written it down already."
          : "It shows on the family’s page of this vendor, for this wedding alone, and stays right if you change it."
      }
      confirmLabel={isShared ? "Stop showing it" : "Show it to them"}
      cancelLabel="Not now"
      destructive={isShared}
      loading={share.isPending}
      onConfirm={submit}
      testID="share-contact-sheet"
    >
      {isShared ? null : <WhatTheyWouldSee contact={contact} />}
    </ConfirmSheet>
  );
}

/**
 * Whether the wedding's family sees whom to ring at a vendor it chose, and AMPM's way to decide it (Q4, D-335). The
 * family never does by itself.
 *
 *   <ShareContact projectId={wedding.id} option={option} contact={contact} canShare={rights.canShareContact} />
 */
export function ShareContact({ projectId, option, contact, canShare }: ShareContactProps) {
  const [isAsking, setAsking] = useState(false);
  const { isContactShared: isShared } = option;
  const canBeRung = contact.phone !== null || contact.email !== null;
  return (
    <Stack gap={2.5}>
      <Text tone="muted">
        {isShared ? "The family sees this contact too." : "Only the team sees this."}
      </Text>
      {canShare && (canBeRung || isShared) ? (
        <Row>
          <Button
            variant="secondary"
            size="sm"
            icon={isShared ? "eye-off" : "eye"}
            onPress={() => setAsking(true)}
            testID="share-contact"
          >
            {isShared ? "Stop showing the family" : "Show it to the family"}
          </Button>
        </Row>
      ) : null}
      <ShareContactSheet
        {...{ projectId, option, contact }}
        isOpen={isAsking}
        onClose={() => setAsking(false)}
      />
    </Stack>
  );
}

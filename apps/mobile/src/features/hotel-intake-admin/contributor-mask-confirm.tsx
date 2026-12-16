import { useState } from "react";

import { useMaskHotelIntakeContributor } from "@ampm/api-client";
import type { HotelIntakeContributor } from "@ampm/core";
import { ConfirmSheet, Input, useToast } from "@ampm/ui";

import {
  contributorName,
  maskedText,
  maskReasonError,
  refusalMessage,
} from "./contributors.format";

/** The mask's state: the reason, blank each time the confirm opens, and why it cannot go yet. */
function useMask(
  contributor: HotelIntakeContributor | null,
  onDone: (masked: HotelIntakeContributor) => void,
) {
  const toast = useToast();
  const mask = useMaskHotelIntakeContributor();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [seeded, setSeeded] = useState<HotelIntakeContributor | null>(null);
  if (contributor !== seeded) {
    setSeeded(contributor);
    setReason("");
    setError(undefined);
  }
  const confirm = (): void => {
    if (!contributor || mask.isPending) return;
    const wrong = maskReasonError(reason);
    if (wrong) return setError(wrong);
    mask.mutate(
      { id: contributor.id, body: { reason: reason.trim() } },
      {
        onSuccess: (masked) => {
          toast.show({
            title: "Contributor masked",
            description: maskedText(masked.cleared),
            tone: "success",
          });
          onDone(masked.contributor);
        },
        onError: (refused) => setError(refusalMessage(refused, "Could not mask the contributor")),
      },
    );
  };
  const change = (next: string): void => {
    setReason(next);
    setError(undefined);
  };
  return { reason, change, error, confirm, pending: mask.isPending };
}

export interface ContributorMaskConfirmProps {
  /** The contributor to mask; null when closed. */
  readonly contributor: HotelIntakeContributor | null;
  readonly onClose: () => void;
  /** After masking, with the contributor as the server now holds them. */
  readonly onDone: (masked: HotelIntakeContributor) => void;
}

/**
 * Mask a contributor for good (Slice 14d, D-201), with the reason the audit keeps: a ConfirmSheet, the
 * gold outline (never red), because it cannot be undone. Their details are emptied, their codes' and
 * consents' addresses cleared, their name and mobile taken out of the change log, and their sessions
 * ended; they leave the request.
 *
 *   <ContributorMaskConfirm contributor={masking} onClose={back} onDone={showMasked} />
 */
export function ContributorMaskConfirm({
  contributor,
  onClose,
  onDone,
}: ContributorMaskConfirmProps) {
  const state = useMask(contributor, onDone);
  const name = contributor ? contributorName(contributor) : "";
  return (
    <ConfirmSheet
      open={contributor !== null}
      onClose={onClose}
      title={`Mask ${name}?`}
      description="Their name, designation and mobile are cleared everywhere AMPM keeps them, their sessions end and they leave the request. This cannot be undone; what they entered on the form stays."
      confirmLabel="Mask contributor"
      destructive
      loading={state.pending}
      onConfirm={state.confirm}
      testID="contributor-mask-confirm"
    >
      <Input
        label="Reason"
        required
        helpText="Kept in the audit log, for example how they asked."
        value={state.reason}
        onChangeText={state.change}
        errorText={state.error}
        multiline
        testID="contributor-mask-reason"
      />
    </ConfirmSheet>
  );
}

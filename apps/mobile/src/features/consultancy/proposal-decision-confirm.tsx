import type { HotelProposalDecision } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

/** The decisions that settle the proposal; asking for a revision keeps it open, so it needs no check. */
export type FinalDecision = Exclude<HotelProposalDecision, "revision_requested">;

const WORDS: Record<
  FinalDecision,
  { readonly title: string; readonly description: string; readonly confirmLabel: string }
> = {
  accepted: {
    title: "Accept this proposal?",
    description:
      "AMPM will go ahead and arrange the booking with the hotel on these terms. You can't change your answer here afterwards.",
    confirmLabel: "Yes, accept it",
  },
  declined: {
    title: "Decline this proposal?",
    description:
      "To change something in it, ask for a revision instead. You can't change your answer here afterwards.",
    confirmLabel: "Yes, decline it",
  },
};

export interface ProposalDecisionConfirmProps {
  /** The decision waiting for a yes, or null while none is. */
  readonly asking: FinalDecision | null;
  readonly loading: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (decision: FinalDecision) => void;
}

/**
 * Accepting or declining a proposal cannot be undone in the app, so one tap is not enough (D-250): the
 * sheet says what follows and takes the yes.
 */
export function ProposalDecisionConfirm({
  asking,
  loading,
  onClose,
  onConfirm,
}: ProposalDecisionConfirmProps) {
  const words = WORDS[asking ?? "accepted"];
  return (
    <ConfirmSheet
      open={asking !== null}
      onClose={onClose}
      title={words.title}
      description={words.description}
      confirmLabel={words.confirmLabel}
      destructive={asking === "declined"}
      loading={loading}
      onConfirm={() => {
        if (asking) onConfirm(asking);
      }}
      testID="proposal-decision-confirm"
    />
  );
}

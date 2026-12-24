import { useAnswerVendor, useChooseVendor, useNoVendorSuits } from "@ampm/api-client";

import { neededAfterYours } from "@/features/approvals/approvals.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useSayAnswer } from "@/features/approvals/use-say-answer";

import { waitingPrice, type Offer } from "./family-works";

export interface VendorChoice {
  /** Whoever of the family must say yes to the price after the reader; null when theirs settles it. */
  readonly needed: string | null;
  readonly isChoosing: boolean;
  readonly choose: (onDone: () => void) => void;
  readonly isShortlisting: boolean;
  readonly shortlist: (onDone: () => void) => void;
  readonly isDeclining: boolean;
  readonly decline: (onDone: () => void, why: string) => void;
}

/**
 * The family's answers about one vendor: yes, for later, or no (CP-26, AC-08.4). A press while one is on its way is
 * ignored.
 *
 *   const { choose, isChoosing } = useVendorChoice(wedding.id, offer);
 */
export function useVendorChoice(projectId: string, offer: Offer): VendorChoice {
  const say = useSayAnswer();
  const readerId = useReaderId();
  const choosing = useChooseVendor(projectId);
  const answering = useAnswerVendor(projectId);
  const { id: optionId, vendor, standing } = offer.option;
  const isChosen = standing !== "open";
  const approval = waitingPrice(offer)?.approval ?? null;
  const needed = approval && neededAfterYours(approval, readerId);
  const isBusy = choosing.isPending || answering.isPending;
  const saying = answering.isPending ? answering.variables.decision : null;
  return {
    needed,
    isChoosing: choosing.isPending,
    choose: (onDone) => {
      if (isBusy) return;
      const settled = isChosen
        ? "You said yes. It’s agreed."
        : `You chose ${vendor.name}. We’ll take it from here.`;
      const thanks = needed ? `You said yes. We’re waiting for ${needed}.` : settled;
      say(choosing.mutateAsync({ optionId, approvalId: approval?.id ?? null }), thanks, onDone);
    },
    isShortlisting: saying === "shortlisted",
    shortlist: (onDone) => {
      if (isBusy) return;
      const sent = answering.mutateAsync({ optionId, decision: "shortlisted" });
      say(sent, `${vendor.name} is on your shortlist.`, onDone);
    },
    isDeclining: saying === "declined",
    decline: (onDone, why) => {
      if (isBusy) return;
      const comment = why === "" ? null : why;
      const sent = answering.mutateAsync({ optionId, decision: "declined", comment });
      say(sent, `You said no to ${vendor.name}.`, onDone);
    },
  };
}

/**
 * Saying that none of them suits, with what is missing.
 *
 *   const none = useNoneOfThem(wedding.id);
 *   none.send(work.open, "Somebody who films too", close);
 */
export function useNoneOfThem(projectId: string) {
  const say = useSayAnswer();
  const none = useNoVendorSuits(projectId);
  return {
    isSending: none.isPending,
    send: (offers: readonly Offer[], comment: string, onDone: () => void): void => {
      if (none.isPending) return;
      const optionIds = offers.map(({ option }) => option.id);
      say(
        none.mutateAsync({ optionIds, comment }),
        "We have it. We’ll look again for you.",
        onDone,
      );
    },
  };
}

import type { ClientVendorProposal } from "@ampm/core";
import { Row, Stack } from "@ampm/ui";

import { alsoSeenBy } from "@/features/approvals/approvals.format";
import { ApprovePanel } from "@/features/approvals/approve-panel";
import { AskForChanges } from "@/features/approvals/ask-for-changes";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";

import { ChooseSheet } from "./choose-sheet";
import { hasPriceEnded, type Offer } from "./family-works";
import { NO_TO_VENDOR, NotForUs } from "./not-for-us";
import { useAskingToChoose } from "./use-asking-to-choose";
import { usePriceAnswer } from "./use-price-answer";
import { useVendorChoice } from "./use-vendor-choice";

export interface PriceAnswersProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** The version that waits for their answer. */
  readonly price: ClientVendorProposal;
  /** `stack` on the price's card, `row` at a phone's foot, where the card has the note. */
  readonly look: "stack" | "row";
}

/** What asking for changes does, and the way to send it. */
function useChanges({ price: { approval } }: Pick<PriceAnswersProps, "price">) {
  const readerId = useReaderId();
  const { pending, send } = usePriceAnswer(approval);
  return {
    description:
      `We’ll go back to them and send you a new price. ${alsoSeenBy(approval, readerId)}`.trim(),
    placeholder: "e.g. For two evenings instead of three, and a lower price",
    isSending: pending === "revision_requested",
    onSend: (comment: string, onDone: () => void) => send("revision_requested", comment, onDone),
  };
}

/** No to the price turns down a vendor that isn't chosen yet; of the one they chose, only the price. */
function useNo({ projectId, offer, price }: Omit<PriceAnswersProps, "look">) {
  const { decline, isDeclining } = useVendorChoice(projectId, offer);
  const { pending, send } = usePriceAnswer(price.approval);
  const { vendor, standing } = offer.option;
  if (standing === "open")
    return {
      title: `Say no to ${vendor.name}?`,
      ...NO_TO_VENDOR,
      isSending: isDeclining,
      onSend: decline,
    };
  return {
    title: "Say no to this price?",
    whyPlaceholder: "e.g. It’s more than we planned for",
    isSending: pending === "rejected",
    onSend: (onDone: () => void, why: string) => send("rejected", why, onDone),
  };
}

/** A price past its last day: only a new one can be agreed, so that is what they ask for. */
function EndedAnswers(props: PriceAnswersProps) {
  const { projectId, offer, price, look } = props;
  const changes = useChanges(props);
  if (!price.approval.canDecide) return null;
  const answers = (
    <>
      <AskForChanges {...changes} recordId={price.id} look={look} testID="vendor-price" />
      {offer.option.canDecide ? <NotForUs projectId={projectId} offer={offer} look={look} /> : null}
    </>
  );
  return look === "row" ? <Row gap={2.5}>{answers}</Row> : <Stack gap={2.5}>{answers}</Stack>;
}

function Answers(props: PriceAnswersProps) {
  const { projectId, offer, price, look } = props;
  const readerId = useReaderId();
  const [isAsking, setAsking] = useAskingToChoose(offer);
  const { vendor, standing } = offer.option;
  const changes = useChanges(props);
  const no = useNo(props);
  const label = standing === "open" ? `Choose ${vendor.name}` : "Yes to this price";
  return (
    <>
      <ApprovePanel
        recordId={price.id}
        approval={price.approval}
        readerId={readerId}
        yes={{ label, onPress: () => setAsking(true) }}
        changes={changes}
        no={no}
        look={look}
        hasNote={look === "stack"}
        testID="vendor-price"
      />
      <ChooseSheet
        projectId={projectId}
        offer={offer}
        isOpen={isAsking}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

/**
 * The family's answer to a vendor's price (CP-27, AC-09.2): yes, which chooses the vendor too; a change; or no.
 * Nothing while their wedding is on hold.
 *
 *   <PriceAnswers projectId={wedding.id} offer={offer} price={price} look="stack" />
 */
export function PriceAnswers(props: PriceAnswersProps) {
  const stop = useWeddingStops()(props.projectId);
  if (stop) return null;
  return hasPriceEnded(props.price, new Date()) ? (
    <EndedAnswers {...props} />
  ) : (
    <Answers {...props} />
  );
}

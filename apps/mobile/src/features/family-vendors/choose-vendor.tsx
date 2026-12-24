import { formatShortDay } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { othersTurn } from "@/features/approvals/approvals.format";
import { useReaderId } from "@/features/approvals/use-reader-id";

import { ChooseSheet } from "./choose-sheet";
import { hasPriceEnded, waitingPrice, type Offer } from "./family-works";
import { useAskingToChoose } from "./use-asking-to-choose";

export interface ChooseVendorProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** The page's one gold action: AMPM's pick, or the only one there is. */
  readonly isMain: boolean;
}

/** Why it can't be chosen now though it is still open: the other's yes is wanted, or the price is over. */
function useHeldUp(offer: Offer): string | null {
  const readerId = useReaderId();
  const price = waitingPrice(offer);
  if (!price) return null;
  const now = new Date();
  if (hasPriceEnded(price, now)) {
    const on = formatShortDay(price.validUntil ?? price.sharedAt, now);
    return `This price ended on ${on}. Open their page to ask for a new one.`;
  }
  const turn = othersTurn(price.approval, readerId);
  return turn ? `${turn.title}. ${turn.message}` : null;
}

/**
 * The button that chooses a vendor. Where a price waits, the yes is to it as well. Nothing for somebody whose answer
 * isn't asked for.
 *
 *   <ChooseVendor projectId={wedding.id} offer={offer} isMain={offer.option.isPick} />
 */
export function ChooseVendor({ projectId, offer, isMain }: ChooseVendorProps) {
  const { option } = offer;
  const [isAsking, setAsking] = useAskingToChoose(offer);
  const heldUp = useHeldUp(offer);
  if (!option.canDecide) return null;
  if (heldUp)
    return (
      <Text tone="muted" className="text-md" testID={`choose-held-${option.id}`}>
        {heldUp}
      </Text>
    );
  return (
    <>
      <Button
        variant={isMain ? "primary" : "secondary"}
        fullWidth
        accessibilityLabel={`Choose ${option.vendor.name}`}
        onPress={() => setAsking(true)}
        testID={`choose-${option.id}`}
      >
        Choose
      </Button>
      <ChooseSheet
        projectId={projectId}
        offer={offer}
        isOpen={isAsking}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

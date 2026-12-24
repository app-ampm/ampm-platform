import { useKeptFlag } from "@/lib/kept-state";

import { waitingPrice, type Offer } from "./family-works";

/**
 * Whether they are being asked once more before their yes to a vendor. The question is about the price that waits as
 * it opens, so it closes when another takes that one's place: they never agree to an amount they didn't read.
 *
 *   const [isAsking, setAsking] = useAskingToChoose(offer);
 */
export function useAskingToChoose(offer: Offer): readonly [boolean, (isAsking: boolean) => void] {
  return useKeptFlag(`choose-${offer.option.id}-${waitingPrice(offer)?.id ?? "unpriced"}`);
}

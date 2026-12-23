import { ConfirmSheet } from "@ampm/ui";

import { chooseQuestion } from "./family-vendors.format";
import type { Offer } from "./family-works";
import { useVendorChoice } from "./use-vendor-choice";

export interface ChooseSheetProps {
  readonly projectId: string;
  readonly offer: Offer;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * Asks once more before a vendor is chosen, or the price of the one they chose agreed: neither can be taken back here
 * (D-250).
 *
 *   <ChooseSheet projectId={wedding.id} offer={offer} isOpen={isAsking} onClose={close} />
 */
export function ChooseSheet({ projectId, offer, isOpen, onClose }: ChooseSheetProps) {
  const { choose, isChoosing, needed } = useVendorChoice(projectId, offer);
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      {...chooseQuestion(offer, needed)}
      cancelLabel="Not yet"
      loading={isChoosing}
      onConfirm={() => choose(onClose)}
      testID={`choose-sheet-${offer.option.id}`}
    />
  );
}

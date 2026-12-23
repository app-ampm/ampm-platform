import { useWithdrawVendorProposal } from "@ampm/api-client";
import type { VendorProposalItem } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { priceText } from "@/features/wedding-budget/budget.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface TakeBackSheetProps {
  readonly projectId: string;
  readonly vendorName: string;
  /** The version that waits for them. */
  readonly version: VendorProposalItem;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Asks before a price the family is deciding on is taken back from them. */
export function TakeBackSheet({
  projectId,
  vendorName,
  version,
  isOpen,
  onClose,
}: TakeBackSheetProps) {
  const withdraw = useWithdrawVendorProposal(projectId, version.id);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    if (withdraw.isPending) return;
    change(withdraw, undefined, () => ({ title: "The price is taken back", tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title={`Take ${vendorName}’s price back?`}
      description={`The family isn’t asked about ${priceText(version.amount)} any more. You can write another version and share that.`}
      confirmLabel="Take it back"
      cancelLabel="Not now"
      loading={withdraw.isPending}
      onConfirm={submit}
      testID="price-take-back-sheet"
    />
  );
}

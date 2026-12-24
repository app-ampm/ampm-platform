import { useApproval } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";

import { ApprovalSheet } from "@/features/wedding-approvals/approval-sheet";

export interface PriceAnswerSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** The question the price is to the family. */
  readonly approvalId: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Write down what one of the family said to the price on a call or in a message, as for all they are asked (P-9). */
export function PriceAnswerSheet({ wedding, approvalId, isOpen, onClose }: PriceAnswerSheetProps) {
  const { data: approval } = useApproval(approvalId);
  if (!approval) return null;
  return (
    <ApprovalSheet
      wedding={wedding}
      target={isOpen ? { approvalId, isRecording: true } : null}
      waiting={[approval]}
      decided={[]}
      onTarget={(target) => {
        if (target === null) onClose();
      }}
    />
  );
}

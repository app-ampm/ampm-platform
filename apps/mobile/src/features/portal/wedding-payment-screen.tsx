import type { ReactNode } from "react";

import { FamilyPaymentScreen } from "@/features/own-weddings/family-payment-screen";

import { WeddingGate } from "./wedding-gate";

export interface WeddingPaymentScreenProps {
  readonly milestoneId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One payment for the client's own wedding, `/portal/wedding/payments/[milestoneId]` (CP-25, D-325), behind the
 * same gate as the Wedding tab.
 *
 *   <WeddingPaymentScreen milestoneId={milestoneId} tabBar={<AppTabBar />} />
 */
export function WeddingPaymentScreen({ milestoneId, tabBar }: WeddingPaymentScreenProps) {
  return (
    <WeddingGate tabBar={tabBar}>
      {() => <FamilyPaymentScreen milestoneId={milestoneId} tabBar={tabBar} />}
    </WeddingGate>
  );
}

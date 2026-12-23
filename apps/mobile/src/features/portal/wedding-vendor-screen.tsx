import type { ReactNode } from "react";

import { FamilyVendorScreen } from "@/features/family-vendors/family-vendor-screen";

import { WeddingGate } from "./wedding-gate";

export interface WeddingVendorScreenProps {
  readonly optionId: string;
  /** The wedding it is on, as the address names it; without it, whichever of theirs has it. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * One vendor of the client's own wedding, `/portal/wedding/vendors/[optionId]` (CP-27, D-333), behind the same gate
 * as the Wedding tab.
 *
 *   <WeddingVendorScreen optionId={optionId} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingVendorScreen({ optionId, weddingId, tabBar }: WeddingVendorScreenProps) {
  return (
    <WeddingGate tabBar={tabBar}>
      {(weddings) => (
        <FamilyVendorScreen
          projectIds={weddingId ? [weddingId] : weddings.map(({ id }) => id)}
          optionId={optionId}
          tabBar={tabBar}
        />
      )}
    </WeddingGate>
  );
}

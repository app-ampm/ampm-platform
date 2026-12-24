import type { ReactNode } from "react";

import { ChooseVendorScreen } from "@/features/family-vendors/choose-vendor-screen";
import { mainWedding } from "@/features/own-weddings/own-wedding.format";

import { WeddingGate } from "./wedding-gate";

export interface WeddingVendorChoiceScreenProps {
  /** Which kind of work, as the address names it. */
  readonly workKey: string;
  /** The wedding it is for, as the address names it; without it, the one under way. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * Choosing a vendor for the client's own wedding, `/portal/wedding/vendors/choose` (CP-26, D-333), behind the same
 * gate as the Wedding tab.
 *
 *   <WeddingVendorChoiceScreen workKey={work} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingVendorChoiceScreen({
  workKey,
  weddingId,
  tabBar,
}: WeddingVendorChoiceScreenProps) {
  return (
    <WeddingGate tabBar={tabBar}>
      {(weddings) => (
        <ChooseVendorScreen
          projectId={weddingId ?? mainWedding(weddings)?.id ?? ""}
          workKey={workKey}
          tabBar={tabBar}
        />
      )}
    </WeddingGate>
  );
}

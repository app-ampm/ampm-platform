import type { ReactNode } from "react";

import { FamilyFunctionScreen } from "@/features/own-weddings/family-function-screen";
import { mainWedding } from "@/features/own-weddings/own-wedding.format";

import { WeddingGate } from "./wedding-gate";

export interface WeddingFunctionScreenProps {
  readonly functionId: string;
  /** The wedding it is on, as the address names it; without it, the one under way. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * One function of the client's own wedding, `/portal/wedding/functions/[functionId]` (CP-23, D-316), behind the
 * same gate as the Wedding tab it belongs to.
 *
 *   <WeddingFunctionScreen functionId={functionId} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingFunctionScreen({
  functionId,
  weddingId,
  tabBar,
}: WeddingFunctionScreenProps) {
  return (
    <WeddingGate tabBar={tabBar}>
      {(weddings) => (
        <FamilyFunctionScreen
          projectId={weddingId ?? mainWedding(weddings)?.id ?? ""}
          functionId={functionId}
          tabBar={tabBar}
        />
      )}
    </WeddingGate>
  );
}

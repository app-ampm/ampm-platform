import type { ReactNode } from "react";

import { FamilyBudgetLineScreen } from "@/features/own-weddings/family-budget-line-screen";
import { mainWedding } from "@/features/own-weddings/own-wedding.format";

import { WeddingGate } from "./wedding-gate";

export interface WeddingBudgetLineScreenProps {
  readonly lineId: string;
  /** The wedding it is on, as the address names it; without it, the one under way. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * One line of the client's own budget, `/portal/wedding/budget/[lineId]` (CP-25, D-323), behind the same gate
 * as the Wedding tab.
 *
 *   <WeddingBudgetLineScreen lineId={lineId} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingBudgetLineScreen({
  lineId,
  weddingId,
  tabBar,
}: WeddingBudgetLineScreenProps) {
  return (
    <WeddingGate tabBar={tabBar}>
      {(weddings) => (
        <FamilyBudgetLineScreen
          projectId={weddingId ?? mainWedding(weddings)?.id ?? ""}
          lineId={lineId}
          tabBar={tabBar}
        />
      )}
    </WeddingGate>
  );
}

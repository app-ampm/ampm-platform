import type { ReactNode } from "react";

import { FamilyDesignScreen } from "@/features/family-designs/family-design-screen";

import { WeddingGate } from "./wedding-gate";

export interface WeddingDesignScreenProps {
  readonly designId: string;
  /** The wedding it is for, as the address names it; without it, whichever of theirs has it. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * One design of the client's own wedding, `/portal/wedding/designs/[designId]` (CP-29, D-337), behind the same gate as
 * the Wedding tab.
 *
 *   <WeddingDesignScreen designId={designId} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingDesignScreen({ designId, weddingId, tabBar }: WeddingDesignScreenProps) {
  return (
    <WeddingGate tabBar={tabBar}>
      {(weddings) => (
        <FamilyDesignScreen
          projectIds={weddingId ? [weddingId] : weddings.map(({ id }) => id)}
          designId={designId}
          tabBar={tabBar}
        />
      )}
    </WeddingGate>
  );
}

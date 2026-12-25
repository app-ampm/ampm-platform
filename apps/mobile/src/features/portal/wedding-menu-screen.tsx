import type { ReactNode } from "react";

import { FamilyMenuScreen } from "@/features/family-menus/family-menu-screen";

import { WeddingGate } from "./wedding-gate";

export interface WeddingMenuScreenProps {
  readonly menuId: string;
  /** The wedding it is for, as the address names it; without it, whichever of theirs has it. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * One menu of the client's own wedding, `/portal/wedding/menus/[menuId]` (CP-34, D-380), behind the
 * same gate as the Wedding tab.
 *
 *   <WeddingMenuScreen menuId={menuId} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingMenuScreen(props: WeddingMenuScreenProps) {
  const { menuId, weddingId, tabBar } = props;
  return (
    <WeddingGate tabBar={tabBar}>
      {(weddings) => (
        <FamilyMenuScreen
          projectIds={weddingId ? [weddingId] : weddings.map(({ id }) => id)}
          menuId={menuId}
          tabBar={tabBar}
        />
      )}
    </WeddingGate>
  );
}

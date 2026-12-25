import type { ReactNode } from "react";

import { useClientMenu, useWeddingOfMenu } from "@ampm/api-client";

import { FamilyRecordScreen } from "@/features/own-weddings/family-record-screen";
import { familyMenusHref } from "@/features/own-weddings/own-wedding.format";

import { FamilyMenu } from "./family-menu";
import { MenusLoading } from "./family-menus";
import { MENU_NOT_HERE } from "./family-menus.format";

export interface FamilyMenuScreenProps {
  /** The wedding the address names, or every one of theirs: a message about a menu names it alone. */
  readonly projectIds: readonly string[];
  readonly menuId: string;
  readonly tabBar?: ReactNode;
}

/**
 * What is served at one function of the family's wedding, at `/portal/wedding/menus/[menuId]` (CP-34, AC-09.1, D-380):
 * every dish of the versions they were shown, what changed since the one before, and the way to say yes, ask for
 * changes or say no. Never what a plate costs, or that a next version is being written.
 *
 *   <FamilyMenuScreen projectIds={[wedding.id]} menuId={menuId} tabBar={<AppTabBar />} />
 */
export function FamilyMenuScreen({ projectIds, menuId, tabBar }: FamilyMenuScreenProps) {
  const wedding = useWeddingOfMenu(menuId, projectIds);
  const read = useClientMenu({ projectId: wedding.projectId ?? "", menuId });
  return (
    <FamilyRecordScreen
      {...{ wedding, read, projectIds, tabBar }}
      recordId={menuId}
      homeOf={familyMenusHref}
      all="your menus"
      notHere={MENU_NOT_HERE}
      loading={<MenusLoading />}
      testID="menu"
    >
      {({ projectId, record, onBack }) => (
        <FamilyMenu {...{ projectId, onBack, tabBar }} menu={record} />
      )}
    </FamilyRecordScreen>
  );
}

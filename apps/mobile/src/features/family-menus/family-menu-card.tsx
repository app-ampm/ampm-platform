import type { ClientMenuItem } from "@ampm/core";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { dishesWords } from "@/features/menus/menu-look";
import { MenuTile } from "@/features/menus/menu-tile";
import { familyMenuHref } from "@/features/own-weddings/own-wedding.format";
import { cardLine } from "@/features/shown-versions/shown-version.format";

import { menuChip, menuSpoken } from "./family-menus.format";

export interface FamilyMenuCardProps {
  readonly projectId: string;
  readonly menu: ClientMenuItem;
}

/**
 * One menu of the family's (CP-34): the function it is for, how many dishes are on it, and where it stands.
 *
 *   <FamilyMenuCard projectId={wedding.id} menu={menu} />
 */
export function FamilyMenuCard({ projectId, menu }: FamilyMenuCardProps) {
  const readerId = useReaderId();
  const now = new Date();
  return (
    <MenuTile
      title={menu.title}
      servedAt={menu.function}
      chip={menuChip(menu, now)}
      size={dishesWords(menu.current.dishCount)}
      line={cardLine(menu, readerId, now)}
      href={familyMenuHref(projectId, menu.id)}
      spoken={menuSpoken(menu, readerId, now)}
      testID={`family-menu-${menu.id}`}
    />
  );
}

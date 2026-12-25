import type { MenuListItem } from "@ampm/core";

import { MenuTile } from "@/features/menus/menu-tile";
import { weddingMenuHref } from "@/features/weddings/weddings.format";

import { menuChip, menuLine, menuSpoken, sizeWords } from "./menus.format";

export interface MenuCardProps {
  readonly projectId: string;
  readonly menu: MenuListItem;
}

/**
 * One menu in the team's list (TW-35): how much is on it and for how many, and where its version is with the family.
 *
 *   <MenuCard projectId={wedding.id} menu={menu} />
 */
export function MenuCard({ projectId, menu }: MenuCardProps) {
  const now = new Date();
  return (
    <MenuTile
      title={menu.title}
      servedAt={menu.function}
      chip={menuChip(menu, now)}
      size={sizeWords(menu)}
      line={menuLine(menu, now)}
      href={weddingMenuHref(projectId, menu.id)}
      spoken={menuSpoken(menu, now)}
      testID={`menu-${menu.id}`}
    />
  );
}

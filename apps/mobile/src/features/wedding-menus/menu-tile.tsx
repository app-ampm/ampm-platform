import { View } from "react-native";

import type { MenuListItem } from "@ampm/core";
import { Card, Row, Text, useLargeText } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { weddingMenuHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { menuChip, menuLine, menuSpoken, servedWords, sizeWords } from "./menus.format";

export interface MenuTileProps {
  readonly projectId: string;
  readonly menu: MenuListItem;
}

/**
 * One menu of a wedding on a panel, as its functions stand (AFuncsTeam): its name with where its version is, the
 * function it is for, how much is on it and for how many, and what was last said of it. The whole of it opens the
 * menu's page.
 *
 *   <MenuTile projectId={wedding.id} menu={menu} />
 */
export function MenuTile({ projectId, menu }: MenuTileProps) {
  const link = usePageLink();
  const now = new Date();
  const { label, tone } = menuChip(menu, now);
  const size = sizeWords(menu);
  // Large text runs on instead of being cut.
  const lines = useLargeText() ? undefined : 3;
  return (
    <Card
      {...link(weddingMenuHref(projectId, menu.id))}
      accessibilityLabel={menuSpoken(menu, now)}
      className="grow gap-3.5 p-5 lg:px-7 lg:py-6"
      testID={`menu-${menu.id}`}
    >
      <Row gap={3} justify="between" align="center" wrap>
        <Text variant="heading" accessibilityRole="none" className="min-w-0 shrink text-4xl">
          {menu.title}
        </Text>
        <StatusMark label={label} tone={tone} />
      </Row>
      <View>
        <Text className="text-md">{servedWords(menu.function)}</Text>
        {size ? <Text className="text-md">{size}</Text> : null}
      </View>
      <Text tone="muted" numberOfLines={lines} className="text-md">
        {menuLine(menu, now)}
      </Text>
    </Card>
  );
}

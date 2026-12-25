import type { MenuListItem } from "@ampm/core";
import {
  Card,
  FunctionMark,
  functionLook,
  Row,
  Stack,
  StatusChip,
  Text,
  useLargeText,
} from "@ampm/ui";

import { weddingMenuHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { functionWords, menuChip, menuLine, menuSpoken, sizeWords } from "./menus.format";

export interface MenuCardProps {
  readonly projectId: string;
  readonly menu: MenuListItem;
}

/**
 * One menu in the team's list (TW-35): the function it is for in that function's colour, how much is on it and for how
 * many, and where its version is with the family. The whole card opens it.
 *
 *   <MenuCard projectId={wedding.id} menu={menu} />
 */
export function MenuCard({ projectId, menu }: MenuCardProps) {
  const link = usePageLink();
  const now = new Date();
  // Large text runs on instead of being cut.
  const lines = useLargeText() ? undefined : 3;
  const size = sizeWords(menu);
  return (
    <Card
      tone="paper"
      {...link(weddingMenuHref(projectId, menu.id))}
      accessibilityLabel={menuSpoken(menu, now)}
      className="grow gap-3 rounded-2xl p-5"
      testID={`menu-${menu.id}`}
    >
      <Row gap={3.5} align="start">
        <FunctionMark of={functionLook({ key: menu.function.typeKey }).colour} size="lg" />
        <Stack gap={1} className="min-w-0 flex-1">
          <Text variant="heading" className="text-xl md:text-2xl">
            {menu.title}
          </Text>
          <Text tone="muted">{functionWords(menu.function)}</Text>
        </Stack>
      </Row>
      <Row>
        <StatusChip {...menuChip(menu, now)} wraps />
      </Row>
      {size ? <Text weight="bold">{size}</Text> : null}
      <Text tone="muted" numberOfLines={lines}>
        {menuLine(menu, now)}
      </Text>
    </Card>
  );
}

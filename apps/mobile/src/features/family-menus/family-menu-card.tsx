import { View } from "react-native";

import type { ClientMenuItem } from "@ampm/core";
import { Card, Text, useLargeText } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { dishesWords } from "@/features/menus/menu-look";
import { familyMenuHref } from "@/features/own-weddings/own-wedding.format";
import { cardLine } from "@/features/shown-versions/shown-version.format";
import { StatusMark } from "@/components/status-mark";
import { usePageLink } from "@/navigation/use-page-link";

import { forWords, menuChip, menuSpoken } from "./family-menus.format";

export interface FamilyMenuCardProps {
  readonly projectId: string;
  readonly menu: ClientMenuItem;
}

/**
 * One menu of the family's (CP-34): the function it is for, what AMPM or they said of it, how many dishes are on it, and
 * where it stands. The whole card opens it.
 *
 *   <FamilyMenuCard projectId={wedding.id} menu={menu} />
 */
export function FamilyMenuCard({ projectId, menu }: FamilyMenuCardProps) {
  const link = usePageLink();
  const readerId = useReaderId();
  const now = new Date();
  // Large text runs on instead of being cut.
  const lines = useLargeText() ? undefined : 3;
  return (
    <Card
      padding="none"
      {...link(familyMenuHref(projectId, menu.id))}
      accessibilityLabel={menuSpoken(menu, readerId, now)}
      className="grow gap-3 rounded-md p-5 md:px-7 md:py-6.5"
      testID={`family-menu-${menu.id}`}
    >
      <View>
        <Text variant="heading" accessibilityRole="none">
          {menu.title}
        </Text>
        <Text tone="primary" className="pt-1 text-md">
          {forWords(menu.function)}
        </Text>
      </View>
      <Text className="text-md" numberOfLines={lines}>
        {cardLine(menu, readerId, now)}
      </Text>
      <View className="mt-auto flex-row flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-subtle pt-3">
        <Text className="text-sm">{dishesWords(menu.current.dishCount)}</Text>
        <StatusMark {...menuChip(menu, now)} />
      </View>
    </Card>
  );
}

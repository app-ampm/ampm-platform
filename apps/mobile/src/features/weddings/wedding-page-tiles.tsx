import type { WeddingProjectStaffView } from "@ampm/core";
import { Badge, Card, Grid, Icon, Stack, Text, uiCopy, useLargeText } from "@ampm/ui";
import { View } from "react-native";

import { usePageLink } from "@/navigation/use-page-link";

import { useWeddingPageItems, type WeddingPageItem } from "./use-wedding-page-items";

function PageTile({ item }: { readonly item: WeddingPageItem }) {
  const link = usePageLink();
  const { key, label, icon, href, badge = 0, count = 0 } = item;
  const waiting = badge > 0 ? [uiCopy.navRail.badge(badge)] : count > 0 ? [String(count)] : [];
  return (
    <Card
      padding="none"
      className="min-h-20 flex-1 justify-between gap-2 p-3.5"
      {...link(href)}
      accessibilityLabel={[label, ...waiting].join(", ")}
      testID={`wedding-page-${key}`}
    >
      <View className="flex-row items-start justify-between">
        <Icon name={icon} size="md" tone="accent" />
        {badge > 0 ? <Badge count={badge} size="md" /> : null}
        {badge === 0 && count > 0 ? (
          <Text tone="muted" className="text-sm">
            {String(count)}
          </Text>
        ) : null}
      </View>
      <Text weight="semibold" className="text-sm">
        {label}
      </Text>
    </Card>
  );
}

/**
 * A wedding's other pages on a phone, under what comes first on its Overview: every one the person may open is a press
 * away. Nothing for someone who has the Overview alone.
 *
 *   <WeddingPageTiles wedding={wedding} />
 */
export function WeddingPageTiles({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const others = useWeddingPageItems(wedding).filter(({ key }) => key !== "overview");
  const hasLargeText = useLargeText();
  if (others.length === 0) return null;
  return (
    <Stack gap={2.5} testID="wedding-page-tiles">
      <Text variant="heading" accessibilityRole="header">
        All its pages
      </Text>
      <Grid columns={{ base: hasLargeText ? 2 : 3 }} gap={2}>
        {others.map((item) => (
          <PageTile key={item.key} item={item} />
        ))}
      </Grid>
    </Stack>
  );
}

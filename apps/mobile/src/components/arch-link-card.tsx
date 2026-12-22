import { View } from "react-native";
import type { Href } from "expo-router";

import { ArchImage, Card, Icon, Text, type SceneName } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

export interface ArchLinkCardProps {
  readonly scene: SceneName;
  readonly title: string;
  readonly detail: string;
  readonly href: Href;
  readonly testID?: string | undefined;
}

/**
 * One way on, as a night card with its picture in a small arch (Admin-Home): what there is, a quieter
 * line about it, and a chevron. It grows to the height of its cell in a Grid; never `h-full` here, which
 * the phone apps measure against the whole page rather than the cell.
 *
 *   <ArchLinkCard scene="aravalli" title="27 hotels have old rates" detail="…" href="/hotels-admin" />
 */
export function ArchLinkCard({ scene, title, detail, href, testID }: ArchLinkCardProps) {
  const link = usePageLink();
  return (
    <Card
      padding="none"
      {...link(href)}
      accessibilityLabel={`${title}. ${detail}`}
      className="grow flex-row items-center gap-4 rounded-xl py-3.5 pl-3.5 pr-5 md:rounded-bar"
      testID={testID}
    >
      <ArchImage scene={scene} width={54} height={62} behind="elevated" />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="extrabold" className="text-lg">
          {title}
        </Text>
        <Text tone="muted" className="text-md">
          {detail}
        </Text>
      </View>
      <Icon name="chevron-right" tone="muted" size="sm" />
    </Card>
  );
}

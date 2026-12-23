import { View } from "react-native";

import type { DesignListItem } from "@ampm/core";
import { Card, Row, StatusChip, Text, useLargeText } from "@ampm/ui";

import { DesignCover } from "@/features/designs/design-cover";
import { versionName } from "@/features/shown-versions/version.format";
import { weddingDesignHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { designChip, designLine, designSpoken } from "./designs.format";
import { ToAnswer } from "./to-answer";

export interface DesignCardProps {
  readonly projectId: string;
  readonly design: DesignListItem;
}

/**
 * One design on a paper card (Admin-Designs): its picture, which version it stands at, where that is with the family,
 * and a line about it. The whole card opens it.
 *
 *   <DesignCard projectId={wedding.id} design={design} />
 */
export function DesignCard({ projectId, design }: DesignCardProps) {
  const link = usePageLink();
  const now = new Date();
  // Large text runs on instead of being cut.
  const lines = useLargeText() ? undefined : 3;
  return (
    <Card
      tone="paper"
      padding="none"
      {...link(weddingDesignHref(projectId, design.id))}
      accessibilityLabel={designSpoken(design, now)}
      className="grow"
      testID={`design-${design.id}`}
    >
      <DesignCover
        design={design}
        url={design.current?.cover?.thumbnailUrl}
        className="h-48 w-full"
      />
      <View className="gap-2 px-5 pb-4.5 pt-4">
        <Row gap={2.5} align="start" justify="between">
          <Text variant="heading" className="min-w-0 flex-1 text-xl md:text-2xl">
            {design.title}
          </Text>
          <Text weight="bold" tone="muted" className="shrink-0 pt-1">
            {versionName(design)}
          </Text>
        </Row>
        <Row>
          <StatusChip {...designChip(design, now)} wraps />
        </Row>
        <ToAnswer design={design} />
        <Text tone="muted" numberOfLines={lines}>
          {designLine(design, now)}
        </Text>
      </View>
    </Card>
  );
}

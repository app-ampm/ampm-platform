import { View } from "react-native";

import type { ClientDesignItem } from "@ampm/core";
import { Card, Row, StatusChip, Text, useLargeText } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { familyDesignHref } from "@/features/own-weddings/own-wedding.format";
import { DesignCover } from "@/features/designs/design-cover";
import { whatItIs } from "@/features/designs/design-look";
import { cardChip, cardLine, versionLabel } from "@/features/shown-versions/shown-version.format";
import { usePageLink } from "@/navigation/use-page-link";

import { designSpoken } from "./family-designs.format";

export interface FamilyDesignCardProps {
  readonly projectId: string;
  readonly design: ClientDesignItem;
}

/**
 * One design of the family's on a paper card (CP-28): its picture, what it is for, and where it stands. The whole card
 * opens it.
 *
 *   <FamilyDesignCard projectId={wedding.id} design={design} />
 */
export function FamilyDesignCard({ projectId, design }: FamilyDesignCardProps) {
  const link = usePageLink();
  const readerId = useReaderId();
  const now = new Date();
  // Large text runs on instead of being cut.
  const lines = useLargeText() ? undefined : 3;
  return (
    <Card
      tone="paper"
      padding="none"
      {...link(familyDesignHref(projectId, design.id))}
      accessibilityLabel={designSpoken(design, readerId, now)}
      className="grow md:rounded-3xl"
      testID={`family-design-${design.id}`}
    >
      <DesignCover design={design} url={design.current.cover?.webUrl} className="h-52 w-full" />
      <View className="gap-2 px-5 pb-5 pt-4">
        <Row gap={2.5} align="start" justify="between">
          <Text variant="heading" className="min-w-0 flex-1 text-xl md:text-2xl">
            {design.title}
          </Text>
          <Text weight="bold" tone="muted" className="shrink-0 pt-1">
            {versionLabel(design.current, false)}
          </Text>
        </Row>
        <Text tone="muted">{whatItIs(design)}</Text>
        <Row>
          <StatusChip {...cardChip(design, now)} wraps />
        </Row>
        <Text numberOfLines={lines}>{cardLine(design, readerId, now)}</Text>
      </View>
    </Card>
  );
}

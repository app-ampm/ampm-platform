import { Pressable, View } from "react-native";

import type { ClientDesignItem } from "@ampm/core";
import { cn, focusRingStyles, pagePress, Text } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { DesignCover } from "@/features/designs/design-cover";
import { familyDesignHref } from "@/features/own-weddings/own-wedding.format";
import { cardChip, versionLabel } from "@/features/shown-versions/shown-version.format";
import { StatusMark } from "@/components/status-mark";
import { usePageLink } from "@/navigation/use-page-link";

import { designSpoken } from "./family-designs.format";

export interface FamilyDesignCardProps {
  readonly projectId: string;
  readonly design: ClientDesignItem;
}

/** "Version 3, for Sangeet". */
const versionFor = ({ current, function: fn }: ClientDesignItem): string =>
  [versionLabel(current, false), fn ? `for ${fn.name}` : null].filter(Boolean).join(", ");

/**
 * One design of the family's (CP-28, ADesigns): its picture, and under it what it is called, which version it is at and
 * where that stands. The whole of it opens its page.
 *
 *   <FamilyDesignCard projectId={wedding.id} design={design} />
 */
export function FamilyDesignCard({ projectId, design }: FamilyDesignCardProps) {
  const link = usePageLink();
  const readerId = useReaderId();
  const now = new Date();
  return (
    <Pressable
      {...pagePress(link(familyDesignHref(projectId, design.id)))}
      accessibilityLabel={designSpoken(design, readerId, now)}
      className={cn("rounded-md active:opacity-80", focusRingStyles)}
      testID={`family-design-${design.id}`}
    >
      <DesignCover
        design={design}
        url={design.current.cover?.webUrl}
        className="h-52 w-full overflow-hidden rounded-md lg:h-72"
      />
      <Text variant="heading" accessibilityRole="none" className="pt-3">
        {design.title}
      </Text>
      <View className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-1">
        <Text className="shrink text-sm">{versionFor(design)}</Text>
        <StatusMark {...cardChip(design, now)} />
      </View>
    </Pressable>
  );
}

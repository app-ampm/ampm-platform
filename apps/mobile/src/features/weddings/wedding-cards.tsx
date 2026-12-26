import { View } from "react-native";

import type { WeddingProjectSummary } from "@ampm/core";
import {
  Card,
  cn,
  PhotoPlaceholder,
  sceneFor,
  Stack,
  StatusChip,
  Text,
  type PageLink,
} from "@ampm/ui";

import { areDatesOpen } from "./dates-open";
import { changesMark, isNow, startsIn, weddingRowSummary, whenAndWhere } from "./weddings.format";

/** Where the drawing is held as it is cropped: a little above its middle, on the towers. */
const EYE_LINE = { left: "50%", top: "42%" } as const;

/** How far off it is, in gold from its first day to its last. */
function Countdown({ wedding }: Pick<WeddingCardProps, "wedding">) {
  const now = new Date();
  if (isNow(wedding, now)) return <StatusChip label="Now" tone="brand" />;
  return (
    <Text weight="extrabold" className="pt-1">
      {startsIn(wedding, now)}
    </Text>
  );
}

/** What stands out about it, under when and where: days that are not fixed, large changes still to look at. */
export function WeddingMarks({
  wedding,
  className = "text-md",
}: Pick<WeddingCardProps, "wedding"> & { readonly className?: string | undefined }) {
  const changes = changesMark(wedding);
  return (
    <>
      {areDatesOpen(wedding) ? (
        <Text tone="muted" className={className}>
          Dates not fixed
        </Text>
      ) : null}
      {changes ? (
        <Text weight="bold" className={cn(className, "text-alert")}>
          {changes}
        </Text>
      ) : null}
    </>
  );
}

interface WeddingCardProps {
  readonly wedding: WeddingProjectSummary;
  /** The nearest has the taller picture. */
  readonly isFirst: boolean;
  readonly link: PageLink;
}

/** One wedding with the drawing of its place along the top. */
export function WeddingCard({ wedding, isFirst, link }: WeddingCardProps) {
  const now = new Date();
  return (
    <Card
      tone="paper"
      padding="none"
      {...link}
      accessibilityLabel={weddingRowSummary(wedding, now)}
      className="overflow-hidden rounded-2xl"
      testID={`wedding-card-${wedding.id}`}
    >
      <PhotoPlaceholder
        scene={sceneFor(wedding.destination?.name)}
        position={EYE_LINE}
        className={cn("w-full", isFirst ? "h-36" : "h-24")}
      />
      <View className="flex-row items-start gap-3 px-4 pb-4 pt-3">
        <View className="min-w-0 flex-1">
          <Text variant="heading" className="text-xl">
            {wedding.name}
          </Text>
          <Text tone="muted" className="text-md">
            {whenAndWhere(wedding, now)}
          </Text>
          <WeddingMarks wedding={wedding} />
        </View>
        <Countdown wedding={wedding} />
      </View>
    </Card>
  );
}

export interface WeddingCardsProps {
  readonly weddings: readonly WeddingProjectSummary[];
  readonly linkTo: (projectId: string) => PageLink;
}

/** The weddings on a phone (Team-Weddings): a card each, its place drawn along the top, the nearest first. */
export function WeddingCards({ weddings, linkTo }: WeddingCardsProps) {
  return (
    <Stack gap={3.5} testID="wedding-cards">
      {weddings.map((wedding, index) => (
        <WeddingCard
          key={wedding.id}
          wedding={wedding}
          isFirst={index === 0}
          link={linkTo(wedding.id)}
        />
      ))}
    </Stack>
  );
}

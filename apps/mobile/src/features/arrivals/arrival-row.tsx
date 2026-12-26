import { Pressable, View } from "react-native";

import type { TravelMode } from "@ampm/core";
import {
  Button,
  cn,
  focusRingStyles,
  Icon,
  pressableRowStyles,
  Row,
  StatusChip,
  Text,
  type IconName,
} from "@ampm/ui";

import { JourneyNews } from "@/features/travel/journey-news";
import { timeWords } from "@/features/travel/travel.format";

import { arrivingSummary, carFault, homeWords, lineOf } from "./arrivals.format";
import type { Arriving } from "./arriving";
import { useMarkHere } from "./use-mark-here";

const SIGNS: Readonly<Record<TravelMode, IconName>> = {
  flight: "plane",
  train: "train",
  road: "car",
};

function Time({ at }: Pick<Arriving, "at">) {
  if (at.time === null) return <Text tone="muted">{timeWords(at)}</Text>;
  return (
    <Text variant="heading" accessibilityRole="text" className="text-xl">
      {at.time}
    </Text>
  );
}

/** Who they are, when they come and by what, and what is new of them. */
function RowWords({ arriving }: Pick<ArrivalRowProps, "arriving">) {
  const { journey, at } = arriving;
  const fault = carFault(arriving);
  return (
    <>
      <View className="h-11 w-11 items-center justify-center rounded-full bg-surface-inset">
        <Icon name={SIGNS[journey.mode]} />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text weight="extrabold" className="shrink">
            {homeWords(arriving)}
          </Text>
          <Time at={at} />
        </View>
        <Text tone="muted" className="text-md">
          {lineOf(arriving)}
        </Text>
        <Row gap={2} align="center" wrap>
          <JourneyNews journeys={[journey]} />
          {fault === null ? null : <StatusChip label={fault} tone="warning" size="sm" icon="car" />}
        </Row>
      </View>
    </>
  );
}

export interface ArrivalRowProps {
  readonly projectId: string;
  readonly arriving: Arriving;
  readonly onOpen: (journeyId: string) => void;
  /** They are to be met about now, by somebody who may say that they are here. */
  readonly canMark: boolean;
  /** The first of those: the one gold button of the page. */
  readonly isNext: boolean;
}

/**
 * One household that comes (board Team-Arrivals): what they are on, where they sleep, which car meets them, and one press to
 * say that they are here.
 *
 *   <ArrivalRow projectId={id} arriving={arriving} onOpen={open} canMark isNext={false} />
 */
export function ArrivalRow({ projectId, arriving, onOpen, canMark, isNext }: ArrivalRowProps) {
  const { mark, isPending } = useMarkHere(projectId);
  const { journey } = arriving;
  return (
    <View className="border-t border-subtle py-1 md:flex-row md:items-center md:gap-3">
      <Pressable
        onPress={() => onOpen(journey.id)}
        accessibilityRole="button"
        accessibilityLabel={arrivingSummary(arriving)}
        className={cn(
          "min-w-0 flex-row gap-3 rounded-2xl px-2 py-3 md:flex-1",
          pressableRowStyles,
          focusRingStyles,
        )}
        testID={`arrival-${journey.id}`}
      >
        <RowWords arriving={arriving} />
      </Pressable>
      {canMark ? (
        <Button
          size="sm"
          variant={isNext ? "primary" : "secondary"}
          icon="check"
          className="mb-3 ml-16 self-start md:mb-0 md:ml-0 md:self-center"
          loading={isPending}
          onPress={() => mark(journey, true)}
          accessibilityLabel={`${journey.household.name}: here`}
          testID={`arrival-here-${journey.id}`}
        >
          They’re here
        </Button>
      ) : null}
    </View>
  );
}

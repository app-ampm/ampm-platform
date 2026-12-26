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

import { carFault, homeWords, leavingSummary, lineOf, standingWord } from "./departures.format";
import type { Leaving } from "./leaving";
import { useDeparted } from "./use-departed";

const SIGNS: Readonly<Record<TravelMode, IconName>> = {
  flight: "plane",
  train: "train",
  road: "car",
};

/** Who they are, when they go and by what, and how far they are. */
function RowWords({ leaving }: Pick<LeavingRowProps, "leaving">) {
  const { journey } = leaving;
  const fault = carFault(leaving);
  const standing = standingWord(leaving);
  return (
    <>
      <View className="h-11 w-11 items-center justify-center rounded-full bg-surface-inset">
        <Icon name={journey ? SIGNS[journey.mode] : "bed"} />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text weight="extrabold" className="shrink">
            {homeWords(leaving)}
          </Text>
          {journey?.time ? (
            <Text variant="heading" accessibilityRole="text" className="text-xl">
              {journey.time}
            </Text>
          ) : null}
        </View>
        <Text tone="muted" className="text-md">
          {lineOf(leaving)}
        </Text>
        <Row gap={2} align="center" wrap>
          {standing ? <StatusChip {...standing} size="sm" /> : null}
          {fault === null ? null : <StatusChip label={fault} tone="warning" size="sm" icon="car" />}
        </Row>
      </View>
    </>
  );
}

export interface LeavingRowProps {
  readonly projectId: string;
  readonly leaving: Leaving;
  readonly onOpen: (key: string) => void;
  /** Somebody of them is still here on their day, and the reader may say that they left. */
  readonly canMark: boolean;
  /** The first of those: the one gold button of the page. */
  readonly isNext: boolean;
}

/**
 * One household that goes home (drawn as Team-Arrivals): what takes them, where they slept, and one press to say that
 * they have left.
 *
 *   <LeavingRow projectId={id} leaving={leaving} onOpen={open} canMark isNext={false} />
 */
export function LeavingRow({ projectId, leaving, onOpen, canMark, isNext }: LeavingRowProps) {
  const { say, isPending } = useDeparted(projectId);
  const { key, home, here } = leaving;
  return (
    <View className="border-t border-subtle py-1 md:flex-row md:items-center md:gap-3">
      <Pressable
        onPress={() => onOpen(key)}
        accessibilityRole="button"
        accessibilityLabel={leavingSummary(leaving)}
        className={cn(
          "min-w-0 flex-row gap-3 rounded-2xl px-2 py-3 md:flex-1",
          pressableRowStyles,
          focusRingStyles,
        )}
        testID={`leaving-${key}`}
      >
        <RowWords leaving={leaving} />
      </Pressable>
      {canMark ? (
        <Button
          size="sm"
          variant={isNext ? "primary" : "secondary"}
          icon="check"
          className="mb-3 ml-16 self-start md:mb-0 md:ml-0 md:self-center"
          loading={isPending}
          onPress={() => say(leaving, here, "left")}
          accessibilityLabel={`${home.household.name}: left`}
          testID={`leaving-left-${key}`}
        >
          They’ve left
        </Button>
      ) : null}
    </View>
  );
}

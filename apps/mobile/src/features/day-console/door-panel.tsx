import { View } from "react-native";

import { useCheckIns } from "@ampm/api-client";
import { insideCounts, type FunctionCheckIns } from "@ampm/core";
import { Skeleton, Text } from "@ampm/ui";

import { PageFigures, type PageFigure } from "@/components/page-figures";
import {
  checkInHref,
  functionAtDoor,
  insideWords,
  toComeCount,
} from "@/features/check-ins/check-ins.format";
import { PartError } from "@/features/day-phone/part-error";
import { DayButton } from "@/features/wedding-day/day-button";
import { usePageLink } from "@/navigation/use-page-link";

import type { ConsolePartProps } from "./arriving-panel";

function figuresOf(entry: FunctionCheckIns): readonly PageFigure[] {
  const { expected, inside, others } = insideCounts(entry);
  return [
    { key: "in", value: String(inside), note: `In, of ${expected}` },
    { key: "to-come", value: String(toComeCount(entry)), note: "Still to come" },
    ...(others > 0 ? [{ key: "others", value: String(others), note: "Came without a yes" }] : []),
  ];
}

/**
 * How many of the guests of the function in hand are in, and the way to check them in (ALive, TW-76, D-422). Nothing on a
 * day without one.
 *
 *   <DoorPanel wedding={wedding} now={now} refetchInterval={20_000} />
 */
export function DoorPanel({ wedding: { id: projectId }, now, refetchInterval }: ConsolePartProps) {
  const link = usePageLink();
  const { data, error, refetch } = useCheckIns(projectId, { refetchInterval });
  if (!data) {
    if (!error) return <Skeleton className="h-24 w-full rounded-md" />;
    return <PartError title="In the room" error={error} onRetry={() => void refetch()} />;
  }
  const entry = functionAtDoor(data.functions, now);
  if (!entry) return null;
  return (
    <View className="gap-2" testID="console-door">
      {entry.expected.length > 0 ? (
        <PageFigures figures={figuresOf(entry)} testID="console-door-figures" />
      ) : (
        <Text>{insideWords(entry)}</Text>
      )}
      <DayButton
        variant="link"
        atDesk="sm"
        className="self-start"
        {...link(checkInHref(projectId))}
        testID="console-check-in"
      >
        Check guests in
      </DayButton>
    </View>
  );
}

import { View } from "react-native";

import { countWord, dayOfWeek, formatDayRange } from "@ampm/core";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { useLayoutAt } from "../layout/use-layout-at";
import { Text } from "../text";
import {
  fitDays,
  nightsBetween,
  type FitDay,
  type FitKind,
  type NightsAsked,
} from "./date-fit.layout";

/** A phone has room for nine days, a desk for fifteen. */
const SLOTS = { phone: 9, desk: 15 } as const;

const LOOK: Record<FitKind, string> = {
  night: "border-brand bg-waiting",
  also: "border-dashed border-accent",
  other: "border-subtle",
};

function DayBox({ day, kind }: FitDay) {
  const tone = kind === "other" ? "muted" : "primary";
  return (
    <View
      className={cn(
        "h-15.5 min-w-0 flex-1 items-center justify-center rounded-xs border md:h-18",
        LOOK[kind],
      )}
    >
      <Text tone={tone} className="text-2xs md:text-xs" numberOfLines={1} maxFontSizeMultiplier={1}>
        {dayOfWeek(day).slice(0, 3)}
      </Text>
      <Text
        variant="heading"
        accessibilityRole="none"
        tone={tone}
        className="text-xl md:text-2xl"
        maxFontSizeMultiplier={1}
      >
        {String(Number(day.slice(8)))}
      </Text>
    </View>
  );
}

function Key({ kind, children }: { readonly kind: FitKind; readonly children: string }) {
  return (
    <View className="flex-row items-center gap-2.5">
      <View className={cn("h-3.5 w-4.5 rounded-xs border", LOOK[kind])} />
      <Text variant="caption" className="md:text-xs">
        {children}
      </Text>
    </View>
  );
}

export interface DateFitProps extends NightsAsked {
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * The nights a family asks for among the days round them (AAsk): theirs in brown, and dashed the ones that would also
 * work when they can move by a few days. Said to a screen reader in one sentence. Nothing while there are no dates.
 *
 *   <DateFit from="2027-11-19" to="2027-11-21" isFlexible earliest={indiaDay(new Date())} />
 */
export function DateFit({ className, testID, ...asked }: DateFitProps) {
  const isDesk = useLayoutAt("md");
  const days = fitDays(asked, isDesk ? SLOTS.desk : SLOTS.phone);
  if (days.length === 0) return null;
  const words = uiCopy.dateFit;
  const yours = words.yours(countWord(nightsBetween(asked)), nightsBetween(asked));
  const range = formatDayRange(asked.from, asked.to);
  return (
    <View
      accessible
      role="img"
      accessibilityLabel={`${yours}, ${range}.${asked.isFlexible ? ` ${words.alsoSpoken}` : ""}`}
      className={cn("gap-3", className)}
      testID={testID}
    >
      <View className="flex-row gap-1 md:gap-1.25">
        {days.map((one) => (
          <DayBox key={one.day} {...one} />
        ))}
      </View>
      <View className="flex-row flex-wrap gap-x-6 gap-y-1.5">
        <Key kind="night">{yours}</Key>
        {asked.isFlexible ? <Key kind="also">{words.also}</Key> : null}
      </View>
    </View>
  );
}

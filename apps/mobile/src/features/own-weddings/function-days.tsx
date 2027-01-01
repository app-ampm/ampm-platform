import { Pressable, View } from "react-native";

import { dayOfWeek, spokenTime, type ClientFunction } from "@ampm/core";
import { cn, focusRingStyles, Icon, pagePress, Text, useLayoutAt } from "@ampm/ui";

import { guestWords } from "@/features/wedding-functions/functions.format";
import { usePageLink } from "@/navigation/use-page-link";

import { familyFunctionHref, functionSpoken } from "./family-function.format";

interface FunctionLineProps {
  readonly projectId: string;
  readonly fn: ClientFunction;
}

/** Its name and its place, and under them for how many, where the line has no room for that at its end. */
function WhatAndWhere({ fn, guests }: Pick<FunctionLineProps, "fn"> & { guests: string | null }) {
  return (
    <View className="min-w-0 flex-1">
      <Text
        variant="heading"
        accessibilityRole="none"
        className="text-2xl md:text-3xl lg:text-2xl xl:text-3xl"
      >
        {fn.name}
      </Text>
      <Text className="text-md">{fn.venue?.name ?? "Venue to come"}</Text>
      {guests ? (
        <Text tone="muted" className="text-sm">
          {guests}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * One function: when it starts in gold, its name and where, for how many (from 768; under the place where the line is
 * short), and the way to its page.
 */
function FunctionLine({ projectId, fn }: FunctionLineProps) {
  const link = usePageLink();
  const { startTime, guestEstimate } = fn;
  const guests = guestEstimate === null ? null : guestWords(guestEstimate);
  // From 1024 to 1280 the card stands beside the column that says who runs it, and its lines are short.
  const isShort = useLayoutAt("lg") !== useLayoutAt("xl");
  return (
    <Pressable
      {...pagePress(link(familyFunctionHref(projectId, fn.id)))}
      accessibilityLabel={[functionSpoken(fn), guests].filter(Boolean).join(", ")}
      className={cn(
        "min-h-17 flex-row items-center gap-3.5 border-t border-subtle py-3 active:opacity-80 md:gap-6",
        focusRingStyles,
      )}
      testID={`function-line-${fn.id}`}
    >
      <Text
        variant="heading"
        accessibilityRole="none"
        tone="accent"
        className="w-24 shrink-0 text-2xl md:w-28"
      >
        {startTime === null ? "Soon" : spokenTime(startTime)}
      </Text>
      <WhatAndWhere fn={fn} guests={isShort ? guests : null} />
      {guests && !isShort ? (
        <Text tone="muted" className="hidden text-md md:flex">
          {guests}
        </Text>
      ) : null}
      <Icon name="arrow-right" size="sm" tone="accent" />
    </Pressable>
  );
}

/** The functions under the day each is on, in the order the days come. */
function byDay(functions: readonly ClientFunction[]): readonly [string, ClientFunction[]][] {
  const days = new Map<string, ClientFunction[]>();
  for (const fn of functions) {
    days.set(fn.functionDate, [...(days.get(fn.functionDate) ?? []), fn]);
  }
  return [...days].sort(([one], [other]) => one.localeCompare(other));
}

export interface FunctionDaysProps {
  readonly projectId: string;
  readonly functions: readonly ClientFunction[];
}

/**
 * The functions day by day, with when and where each is, on the family's home. The plan of the hotel that the board has
 * here (APortal) waits until AMPM has a drawing of one.
 *
 *   <FunctionDays projectId={wedding.id} functions={standingFunctions(items)} />
 */
export function FunctionDays({ projectId, functions }: FunctionDaysProps) {
  return (
    <View className="gap-6" testID="function-days">
      {byDay(functions).map(([day, items]) => (
        <View key={day} className="border-b border-subtle">
          <Text weight="semibold" tone="primary" className="pb-2 text-md">
            {dayOfWeek(day)}
          </Text>
          {items.map((fn) => (
            <FunctionLine key={fn.id} projectId={projectId} fn={fn} />
          ))}
        </View>
      ))}
    </View>
  );
}

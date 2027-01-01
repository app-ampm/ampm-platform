import { View } from "react-native";

import { Text } from "@ampm/ui";

import type { Countdown } from "./own-wedding.format";

export interface DaysToGoProps {
  /** Nothing is shown while no day is counted: after the wedding, and while it is on hold. */
  readonly count: Countdown | null;
  /** `phone`: the figure over its words. `desk`: larger, with the words beside it. */
  readonly size: "phone" | "desk";
}

/**
 * The days left, as a gold figure on the wedding's photograph (APortal): "45 days to go", or "Today is the day". It is
 * read as one line.
 *
 *   <DaysToGo count={countdown(wedding, new Date())} size="desk" />
 */
export function DaysToGo({ count, size }: DaysToGoProps) {
  if (!count) return null;
  const isDesk = size === "desk";
  const figure = isDesk ? "text-7xl" : "text-5.5xl";
  const word = isDesk ? "text-6.5xl" : "text-4xl";
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${count.big} ${count.line}`}
      className={isDesk ? "shrink-0 flex-row items-end gap-4" : "shrink-0 items-end"}
      testID="wedding-days"
    >
      <Text
        variant="stat"
        tone="accent"
        className={count.isWord ? word : figure}
        // It shares its line with the names, so it grows less than they do.
        maxFontSizeMultiplier={1.2}
      >
        {count.big}
      </Text>
      <Text
        className={isDesk ? "max-w-24 pb-3.5 text-base" : "text-xs"}
        align={isDesk ? "left" : "right"}
        maxFontSizeMultiplier={1.3}
      >
        {isDesk ? count.line.replace(/^(days?) /, "$1\n") : count.line}
      </Text>
    </View>
  );
}

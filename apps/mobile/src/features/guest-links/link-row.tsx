import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn, focusRingStyles, pressableRowStyles, Text } from "@ampm/ui";

export interface LinkRowProps {
  readonly title: string;
  readonly line: string;
  /** Where it stands, or the button that makes it. */
  readonly end: ReactNode;
  /** What a press says it is, once it can be pressed. */
  readonly spoken: string;
  readonly onPress?: (() => void) | undefined;
  readonly testID: string;
}

const ROW = "flex-row flex-wrap items-center gap-3.5 rounded-2xl px-3 py-3";

/**
 * One link of a wedding in a list: whose it is, how often it was opened and until when it opens. A press opens its sheet.
 *
 *   <LinkRow title="Kapoor" line="Not opened yet" end={<StatusChip … />} spoken="…" onPress={open} testID="link-1" />
 */
export function LinkRow({ title, line, end, spoken, onPress, testID }: LinkRowProps) {
  const words = (
    <>
      <View className="min-w-36 flex-1 gap-0.5">
        <Text weight="extrabold">{title}</Text>
        <Text tone="muted" className="text-md">
          {line}
        </Text>
      </View>
      {end}
    </>
  );
  if (!onPress) {
    return (
      <View className={ROW} testID={testID}>
        {words}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      className={cn(ROW, pressableRowStyles, focusRingStyles)}
      testID={testID}
    >
      {words}
    </Pressable>
  );
}

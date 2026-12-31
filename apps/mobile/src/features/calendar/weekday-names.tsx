import { View } from "react-native";

import { WEEKDAY_NAMES } from "@ampm/core";
import { cn, Row, Text } from "@ampm/ui";

const FROM_MONDAY = [...WEEKDAY_NAMES.slice(1), ...WEEKDAY_NAMES.slice(0, 1)];

/**
 * The days' names over the weeks of a month, from Monday. Each day says its own to a screen reader.
 *
 *   <WeekdayNames isShort />
 */
export function WeekdayNames({ isShort = false }: { readonly isShort?: boolean }) {
  return (
    <Row gap={isShort ? 1 : 0} accessibilityElementsHidden aria-hidden>
      {FROM_MONDAY.map((name) => (
        <View key={name} className={cn("flex-1", isShort ? "items-center" : "px-2 pb-2")}>
          <Text tone="muted" className="text-xs">
            {name.slice(0, isShort ? 1 : 3)}
          </Text>
        </View>
      ))}
    </Row>
  );
}

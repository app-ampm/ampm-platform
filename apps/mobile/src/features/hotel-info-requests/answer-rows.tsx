import { View } from "react-native";

import type { AnswerLine } from "@ampm/core";
import { Text } from "@ampm/ui";

/**
 * What the hotel answered, ruled above, between and below: the question quiet at the left with room for a long one, the
 * answer beside it; on a phone the question over the answer. Each reads as one element.
 *
 *   <AnswerRows lines={answers.lines} />
 */
export function AnswerRows({ lines }: { readonly lines: readonly AnswerLine[] }) {
  return (
    <View accessibilityRole="list" className="border-b border-subtle">
      {lines.map(({ label, value }) => (
        <View key={label} role="listitem" className="border-t border-subtle py-3">
          <View
            accessible
            accessibilityLabel={`${label}: ${value}`}
            className="gap-1 md:flex-row md:items-baseline md:gap-5"
          >
            <Text tone="muted" className="text-md md:min-w-0 md:flex-1">
              {label}
            </Text>
            <Text tone="primary" className="text-md md:min-w-0 md:flex-1">
              {value}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

import { View } from "react-native";

import type { ClientGuestNumbers } from "@ampm/core";
import { Card, Text } from "@ampm/ui";

import { askedLine, comingFrom, replyParts, type ReplyPart } from "./family-guests.format";

/** Gold for who comes, a quiet fill for who doesn't, and only an outline for who has still to say. */
const FILL: Readonly<Record<ReplyPart["key"], string>> = {
  yes: "bg-brand",
  no: "bg-field-edge",
  waiting: "border border-field-edge",
};

/** Everybody who is invited as one line, each answer as wide as its share. The words under it say the same. */
function ReplyBar({ parts }: { readonly parts: readonly ReplyPart[] }) {
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="h-3.5 flex-row gap-1"
    >
      {parts.map(({ key, count }) => (
        <View
          key={key}
          className={FILL[key]}
          // Each part's width is its share of the whole; however small, a sliver of it shows.
          style={{ flexGrow: count, flexBasis: 0, minWidth: 6 }}
        />
      ))}
    </View>
  );
}

/**
 * What everybody who is invited has said, as one bar with its words, and whose guests those who come are (AGuestList).
 *
 *   <RepliesPanel numbers={numbers} />
 */
export function RepliesPanel({ numbers }: { readonly numbers: ClientGuestNumbers }) {
  const parts = replyParts(numbers.people);
  const from = comingFrom(numbers);
  return (
    <Card padding="none" className="gap-3.5 p-5 md:px-8 md:py-7" testID="guests-replies">
      <ReplyBar parts={parts} />
      <View role="list" className="flex-row flex-wrap gap-x-6 gap-y-1">
        {parts.map(({ key, count, words, spoken }) => (
          <Text
            key={key}
            role="listitem"
            accessibilityLabel={spoken}
            tone="primary"
            className="text-md"
          >
            <Text weight="semibold" tone="primary" className="text-md">
              {count}
            </Text>
            {` ${words}`}
          </Text>
        ))}
      </View>
      <View className="gap-0.5">
        {from ? <Text className="text-sm">{from}</Text> : null}
        <Text className="text-sm">{askedLine(numbers)}</Text>
      </View>
    </Card>
  );
}

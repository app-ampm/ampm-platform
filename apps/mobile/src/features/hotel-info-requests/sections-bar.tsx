import { View } from "react-native";

import { cn, Row, Text } from "@ampm/ui";

import { FORM_SECTIONS, sectionsText } from "./info-requests.format";

export interface SectionsBarProps {
  readonly sectionsDone: number;
}

/**
 * How far a hotel has come with its form: a bar for each of its seven sections across the card, filled once it is done,
 * and the count in words after them.
 *
 *   <SectionsBar sectionsDone={request.sectionsDone} />
 */
export function SectionsBar({ sectionsDone }: SectionsBarProps) {
  const text = sectionsText({ sectionsDone });
  return (
    <Row gap={3} align="center" accessible accessibilityLabel={`${text} sections done`}>
      <View className="min-w-0 flex-1 flex-row gap-1" aria-hidden>
        {Array.from({ length: FORM_SECTIONS }, (_, index) => (
          <View
            key={index}
            className={cn(
              "h-2.5 flex-1 rounded-xs border",
              index < sectionsDone ? "border-waiting bg-waiting" : "border-strong",
            )}
          />
        ))}
      </View>
      <Text tone="muted" className="text-sm tabular-nums" testID="request-sections-done">
        {text}
      </Text>
    </Row>
  );
}

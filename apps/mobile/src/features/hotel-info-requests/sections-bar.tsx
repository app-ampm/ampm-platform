import { View } from "react-native";

import { cn, Row, Text } from "@ampm/ui";

import { FORM_SECTIONS, sectionsText } from "./info-requests.format";

export interface SectionsBarProps {
  readonly sectionsDone: number;
}

/**
 * How far a hotel has come with its form (Admin-Forms): a bar for each of its seven sections, filled when
 * done, and the count in words beside them.
 *
 *   <SectionsBar sectionsDone={request.sectionsDone} />
 */
export function SectionsBar({ sectionsDone }: SectionsBarProps) {
  const text = sectionsText({ sectionsDone });
  return (
    <Row gap={2.5} align="center" accessible accessibilityLabel={`${text} sections done`}>
      <View className="flex-row gap-0.5" aria-hidden>
        {Array.from({ length: FORM_SECTIONS }, (_, index) => (
          <View
            key={index}
            className={cn(
              "h-5 w-2 rounded-sm",
              index < sectionsDone ? "bg-highlight" : "bg-surface-inset",
            )}
          />
        ))}
      </View>
      <Text weight="bold" className="text-md tabular-nums" testID="request-sections-done">
        {text}
      </Text>
    </Row>
  );
}

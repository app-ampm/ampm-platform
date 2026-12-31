import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "@ampm/ui";

export interface SubSectionProps {
  readonly title: string;
  /** A quiet word at the right of the title. */
  readonly note?: string | undefined;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * One of the parts a page's `Section` is made of, a step smaller than it: "Rooms" under "What they sent".
 *
 *   <SubSection title="Rooms"><AnswerRows lines={lines} /></SubSection>
 */
export function SubSection({ title, note, children, testID }: SubSectionProps) {
  return (
    <View className="gap-3.5" testID={testID}>
      <View className="flex-row flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <Text variant="heading" aria-level={3} className="min-w-36 shrink text-2xl lg:text-2xl">
          {title}
        </Text>
        {note ? (
          <Text tone="muted" className="text-sm">
            {note}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

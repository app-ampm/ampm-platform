import type { ReactNode } from "react";
import { View } from "react-native";

import { cn, Text } from "@ampm/ui";

export interface RequestPartProps {
  /** The question it answers: "Which nights?". */
  readonly title: string;
  /** The first has no rule over it. */
  readonly isFirst?: boolean | undefined;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/** One question of the asking page and the fields that answer it (AAsk), a rule over each but the first. */
export function RequestPart({ title, isFirst = false, children, testID }: RequestPartProps) {
  return (
    <View
      role="group"
      aria-label={title}
      className={cn("gap-4 lg:gap-5", !isFirst && "border-t border-subtle pt-7 lg:pt-9")}
      testID={testID}
    >
      <Text variant="heading" className="lg:text-4xl">
        {title}
      </Text>
      {children}
    </View>
  );
}

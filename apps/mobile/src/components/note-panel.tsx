import type { ReactNode } from "react";
import { View } from "react-native";

import { Card, Icon, Text, type IconName } from "@ampm/ui";

export interface NotePanelProps {
  readonly icon: IconName;
  readonly title: string;
  readonly text: string;
  /** What may be done about it, under the words. */
  readonly children?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * Something worth saying beside what the page is about: a gold icon, a line and a sentence or two (APlans' "Why isn’t
 * it free?", ADemo's "Like what you see?"). A state of the page itself is a `Callout`.
 *
 *   <NotePanel icon="lock" title="Why isn’t it free?" text="Hotels don’t publish these rates." />
 */
export function NotePanel({ icon, title, text, children, testID }: NotePanelProps) {
  return (
    <Card padding="none" className="flex-row items-start gap-4 p-5 md:px-8 md:py-7" testID={testID}>
      <Icon name={icon} tone="accent" className="mt-0.5" />
      <View className="min-w-0 flex-1">
        <Text variant="subheading" aria-level={2}>
          {title}
        </Text>
        <Text className="pt-1 text-md">{text}</Text>
        {children ? <View className="pt-3.5">{children}</View> : null}
      </View>
    </Card>
  );
}

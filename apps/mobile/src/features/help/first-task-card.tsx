import { Button, Stack, Text, type PageLink } from "@ampm/ui";
import { View } from "react-native";

import type { FirstTask } from "./first-tasks";

export interface FirstTaskCardProps {
  readonly task: FirstTask;
  /** Where its button goes, and what a press does. */
  readonly link: PageLink;
}

/**
 * One thing to start with, set into a paper card: what it is, how it goes, and the button to its page.
 *
 *   <FirstTaskCard task={task} link={link(task.href)} />
 */
export function FirstTaskCard({ task, link }: FirstTaskCardProps) {
  return (
    <View className="items-start gap-3 rounded-lg bg-surface-inset p-4" testID="first-task">
      <Stack gap={1}>
        <Text variant="subheading" accessibilityRole="none">
          {task.title}
        </Text>
        <Text variant="bodySmall" tone="muted">
          {task.line}
        </Text>
      </Stack>
      <Button variant="ink" size="sm" {...link} testID="first-task-open">
        {task.button}
      </Button>
    </View>
  );
}

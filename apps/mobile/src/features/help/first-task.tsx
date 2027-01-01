import { View } from "react-native";

import { Button, Text, type PageLink } from "@ampm/ui";

import type { FirstTask } from "./first-tasks";

export interface FirstTaskPartProps {
  readonly task: FirstTask;
  /** Where its button goes, and what a press does. */
  readonly link: PageLink;
  /** On the ivory card, or set into a panel. */
  readonly on?: "ivory" | "panel" | undefined;
}

/**
 * One thing to start with: what it is, how it goes, and the button to its page.
 *
 *   <FirstTaskPart on="ivory" task={task} link={link(task.href)} />
 */
export function FirstTaskPart({ task, link, on = "panel" }: FirstTaskPartProps) {
  const isIvory = on === "ivory";
  return (
    <View
      className={isIvory ? "gap-3.5" : "items-start gap-3.5 rounded-md bg-surface-inset p-5"}
      testID="first-task"
    >
      <View className="gap-1">
        <Text variant="subheading" accessibilityRole="none">
          {task.title}
        </Text>
        <Text className="text-md">{task.line}</Text>
      </View>
      <Button
        variant={isIvory ? "ink" : "primary"}
        fullWidth={isIvory}
        size={isIvory ? undefined : "sm"}
        {...link}
        testID="first-task-open"
      >
        {task.button}
      </Button>
    </View>
  );
}

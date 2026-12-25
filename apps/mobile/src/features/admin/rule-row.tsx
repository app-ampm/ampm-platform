import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Icon, pressableRowStyles, Text, useLayoutAt } from "@ampm/ui";

import type { RuleLine } from "./rules";
import { isUnset } from "./rules.find";

export interface RuleRowProps {
  readonly line: RuleLine;
  /** Whether the reader may change it; the others open what is stored. */
  readonly canChange: boolean;
  readonly onOpen: () => void;
}

/** The end of the row: what a press does, in a word at a desk and as a chevron on a phone. */
function RowEnd({ canChange }: Pick<RuleRowProps, "canChange">) {
  const isWide = useLayoutAt("md");
  if (!isWide) return <Icon name="chevron-right" size="sm" tone="muted" />;
  return (
    <Text
      weight="bold"
      tone={canChange ? "accent" : "muted"}
      className="w-16 text-right web:group-hover:underline"
    >
      {canChange ? "Change" : "See"}
    </Text>
  );
}

/**
 * One rule of the page in the team's new look: its name and note, its value, and what a press does. A value nobody has
 * set yet is red, for whoever can set it.
 *
 *   <RuleRow line={line} canChange onOpen={() => open(line.settingKey)} />
 */
export function RuleRow({ line, canChange, onOpen }: RuleRowProps) {
  const isAlert = canChange && isUnset(line);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${line.name}: ${line.value}. ${canChange ? "Change it" : "See it"}`}
      onPress={onOpen}
      className={cn(
        "group min-h-14 flex-row items-center gap-3 border-t border-subtle px-3 py-2.5 md:gap-4",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`rule-${line.settingKey}-${line.path || "all"}`}
    >
      <View className="min-w-0 flex-1">
        <Text weight="bold">{line.name}</Text>
        {line.note ? (
          <Text tone="muted" className="text-md">
            {line.note}
          </Text>
        ) : null}
      </View>
      <Text
        weight="bold"
        className={cn(
          "max-w-36 text-right md:w-48 md:max-w-none md:text-left",
          isAlert && "text-alert",
        )}
      >
        {line.value}
      </Text>
      <RowEnd canChange={canChange} />
    </Pressable>
  );
}

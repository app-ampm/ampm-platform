import { View } from "react-native";

import { Button, cn, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import type { RuleGroup, RuleLine } from "./rules";

interface RuleRowProps {
  readonly line: RuleLine;
  readonly isFirst: boolean;
  readonly canChange: boolean;
  readonly onOpen: () => void;
}

/** One rule: its name and note, and its value on the button that opens it. */
function RuleRow({ line, isFirst, canChange, onOpen }: RuleRowProps) {
  return (
    <View
      role="listitem"
      className={cn(
        "min-h-16 flex-row items-center gap-3 py-2.5",
        isFirst ? "" : "border-t border-subtle",
      )}
    >
      <View className="min-w-0 flex-1">
        <Text weight="bold" className="md:text-lg">
          {line.name}
        </Text>
        {line.note ? (
          <Text tone="muted" className="text-md">
            {line.note}
          </Text>
        ) : null}
      </View>
      <Button
        variant="secondary"
        size="sm"
        icon={canChange ? "edit" : undefined}
        onPress={onOpen}
        accessibilityLabel={`${line.name}: ${line.value}. ${canChange ? "Change it" : "See it"}`}
        className="max-w-48 shrink-0 md:max-w-56"
        testID={`rule-${line.settingKey}-${line.path || "all"}`}
      >
        {line.value}
      </Button>
    </View>
  );
}

export interface RulesPanelProps {
  readonly group: RuleGroup;
  /** Whether the reader may change a setting; the others open what is stored. */
  readonly canChange: (settingKey: string) => boolean;
  readonly onOpen: (settingKey: string) => void;
}

/**
 * One panel of the rules page (Admin-Rules): each rule with its value on an outlined button.
 *
 *   <RulesPanel group={group} canChange={canChange} onOpen={openSetting} />
 */
export function RulesPanel({ group, canChange, onOpen }: RulesPanelProps) {
  return (
    <Panel title={group.title} testID={`rules-${group.key}`}>
      <View accessibilityRole="list">
        {group.lines.map((line, index) => (
          <RuleRow
            key={`${line.settingKey}.${line.path}`}
            line={line}
            isFirst={index === 0}
            canChange={canChange(line.settingKey)}
            onOpen={() => onOpen(line.settingKey)}
          />
        ))}
      </View>
    </Panel>
  );
}

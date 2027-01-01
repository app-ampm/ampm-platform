import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Icon, pressableRowStyles, Text } from "@ampm/ui";

import type { RuleLine } from "./rules";
import { isUnset } from "./rules.find";

export interface RuleRowProps {
  readonly line: RuleLine;
  /** Whether the reader may change it; the others open what is stored. */
  readonly canChange: boolean;
  readonly onOpen: () => void;
}

/** The value as it stands in a field, for whoever may change it; a gold sign where nobody has set one yet. */
function ValueBox({ value, isMissing }: { readonly value: string; readonly isMissing: boolean }) {
  return (
    <View
      className={cn(
        "min-h-12 w-36 shrink-0 flex-row items-center gap-2 rounded border px-4 py-2 md:w-48",
        isMissing ? "border-brand" : "border-field-edge",
      )}
    >
      {isMissing ? <Icon name="alert-circle" size="sm" tone="accent" /> : null}
      <Text tone={isMissing ? "accent" : "primary"} className="min-w-0 flex-1 text-md">
        {value}
      </Text>
    </View>
  );
}

/** The value as plain words for whoever may only read it, and the way to all of what is stored. */
function ValueRead({ value }: { readonly value: string }) {
  return (
    <View className="max-w-36 shrink-0 items-end md:max-w-64">
      <Text tone="primary" className="text-right text-md">
        {value}
      </Text>
      <Text variant="bodySmall" className="underline">
        See
      </Text>
    </View>
  );
}

/**
 * One rule (ARules): its name and note, and its value, in a box for whoever may change it. The whole row opens it.
 *
 *   <RuleRow line={line} canChange onOpen={() => open(line.settingKey)} />
 */
export function RuleRow({ line, canChange, onOpen }: RuleRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${line.name}: ${line.value}. ${canChange ? "Change it" : "See it"}`}
      onPress={onOpen}
      className={cn(
        "min-h-17 flex-row items-center gap-4 border-t border-subtle py-2.5",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`rule-${line.settingKey}-${line.path || "all"}`}
    >
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {line.name}
        </Text>
        {line.note ? <Text variant="bodySmall">{line.note}</Text> : null}
      </View>
      {canChange ? (
        <ValueBox value={line.value} isMissing={isUnset(line)} />
      ) : (
        <ValueRead value={line.value} />
      )}
    </Pressable>
  );
}

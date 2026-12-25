import { Pressable, View } from "react-native";

import { cn, FilterChip, focusRingStyles, pressableRowStyles, ScrollRow, Text } from "@ampm/ui";

import type { KindOption, RuleKind } from "./rules.find";

const LABEL = "Which rules";

export interface RuleKindsProps {
  readonly kinds: readonly KindOption[];
  readonly value: RuleKind;
  readonly onChange: (kind: RuleKind) => void;
}

/**
 * The kinds of rule beside the list, where the window has room for them: each with how many it has, and the one on
 * show marked.
 *
 *   <RuleKindList kinds={kinds} value={kind} onChange={setKind} />
 */
export function RuleKindList({ kinds, value, onChange }: RuleKindsProps) {
  return (
    <View role="group" accessibilityLabel={LABEL} testID="rule-kinds">
      {kinds.map((kind) => {
        const isOn = kind.value === value;
        return (
          <Pressable
            key={kind.value}
            accessibilityRole="button"
            accessibilityLabel={`${kind.label}, ${kind.count}`}
            accessibilityState={{ selected: isOn }}
            aria-pressed={isOn}
            onPress={() => onChange(kind.value)}
            className={cn(
              "min-h-touch flex-row items-center justify-between gap-3 rounded-lg px-3.5",
              pressableRowStyles,
              focusRingStyles,
              isOn && "bg-surface-inset",
            )}
            testID={`rule-kind-${kind.value}`}
          >
            <Text weight={isOn ? "extrabold" : "medium"} className="min-w-0 shrink">
              {kind.label}
            </Text>
            <Text tone="muted" className="text-md">
              {kind.count}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The same kinds as chips in one row over the list, on a phone and in a narrower window.
 *
 *   <RuleKindChips kinds={kinds} value={kind} onChange={setKind} />
 */
export function RuleKindChips({ kinds, value, onChange }: RuleKindsProps) {
  return (
    <ScrollRow bleeds accessibilityLabel={LABEL} testID="rule-kinds">
      {kinds.map((kind) => (
        <FilterChip
          key={kind.value}
          label={kind.label}
          count={kind.count}
          selected={kind.value === value}
          onPress={() => onChange(kind.value)}
          testID={`rule-kind-${kind.value}`}
        />
      ))}
    </ScrollRow>
  );
}

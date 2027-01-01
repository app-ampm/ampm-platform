import { View } from "react-native";

import type { ClientGuestFunction } from "@ampm/core";
import { ProgressBar, Section, Text } from "@ampm/ui";

import { functionLine, functionSpoken } from "./family-guests.format";

interface OneFunctionProps {
  readonly fn: ClientGuestFunction;
  /** Its share of the function most come to. */
  readonly share: number;
}

/** One function: its name and how many come, the bar, and what they eat. */
function OneFunction({ fn, share }: OneFunctionProps) {
  const line = functionLine(fn);
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={functionSpoken(fn)}
      className="gap-2 border-t border-subtle py-3.5"
      testID={`guests-function-${fn.id}`}
    >
      <View className="flex-row items-baseline justify-between gap-4">
        <Text weight="semibold" tone="primary" className="min-w-0 shrink">
          {fn.name}
        </Text>
        <Text variant="heading" accessibilityRole="none">
          {fn.coming}
        </Text>
      </View>
      {/* The row is read out whole, so the bar has nothing to add. */}
      <View aria-hidden>
        <ProgressBar size="sm" value={share} />
      </View>
      {line ? <Text className="text-sm">{line}</Text> : null}
    </View>
  );
}

export interface FunctionBarsProps {
  readonly functions: readonly ClientGuestFunction[];
}

/**
 * How many come to each function, and what they eat, the longest bar where most come (AGuestList).
 *
 *   <FunctionBars functions={numbers.functions} />
 */
export function FunctionBars({ functions }: FunctionBarsProps) {
  if (functions.length === 0) return null;
  const most = Math.max(1, ...functions.map(({ coming }) => coming));
  return (
    <Section title="Function by function" titleClassName="lg:text-3xl">
      <View role="list" testID="guests-functions">
        {functions.map((fn) => (
          <OneFunction key={fn.id} fn={fn} share={fn.coming / most} />
        ))}
      </View>
    </Section>
  );
}

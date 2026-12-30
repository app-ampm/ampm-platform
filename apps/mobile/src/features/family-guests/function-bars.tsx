import { View } from "react-native";

import type { ClientGuestFunction } from "@ampm/core";
import { FunctionBar, Row, Stack, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
import { useWindowClass } from "@/navigation/use-window-class";

import { childrenWords, foodWords, functionSpoken } from "./family-guests.format";

/** The longest bar's share of its line at a desk, so the children beside it always have room (Portal-Guests). */
const LONGEST_AT_A_DESK = 0.84;

interface OneFunctionProps {
  readonly fn: ClientGuestFunction;
  readonly share: number;
}

function OneFunction({ fn, share }: OneFunctionProps) {
  const { isWide } = useWindowClass();
  const food = foodWords(fn, !isWide);
  const children = isWide ? childrenWords(fn.children) : null;
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={functionSpoken(fn)}
      className="flex-row flex-wrap items-center gap-x-4.5 gap-y-1"
      testID={`guests-function-${fn.id}`}
    >
      <FunctionBar of={functionLook({ key: fn.kind }).colour} share={share}>
        <Text variant="heading" accessibilityRole="none" className="md:text-5xl">
          {fn.coming}
        </Text>
        <Text weight="bold" className="shrink md:text-xl">
          {fn.name}
        </Text>
        {food ? (
          <Text weight="bold" className="ml-auto pl-2 text-sm md:text-base">
            {food}
          </Text>
        ) : null}
      </FunctionBar>
      {children ? <Text tone="muted">{children}</Text> : null}
    </View>
  );
}

export interface FunctionBarsProps {
  readonly functions: readonly ClientGuestFunction[];
}

/**
 * How many come to each function, as bars in the functions' own colours, the longest where most come (App-Guests).
 *
 *   <FunctionBars functions={numbers.functions} />
 */
export function FunctionBars({ functions }: FunctionBarsProps) {
  const { isWide } = useWindowClass();
  const most = Math.max(1, ...functions.map(({ coming }) => coming));
  const longest = isWide ? LONGEST_AT_A_DESK : 1;
  if (functions.length === 0) return null;
  return (
    <Stack gap={3}>
      {isWide ? (
        <Row>
          <Text variant="title" accessibilityRole="header" aria-level={2}>
            Function by function
          </Text>
        </Row>
      ) : null}
      <View accessibilityRole="list" className="gap-2 md:gap-3" testID="guests-functions">
        {functions.map((fn) => (
          <OneFunction key={fn.id} fn={fn} share={(fn.coming / most) * longest} />
        ))}
      </View>
    </Stack>
  );
}

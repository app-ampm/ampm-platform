import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Text, useArrowKeys } from "@ampm/ui";

export type PayWay = "online" | "transfer";

const WAYS = [
  { value: "online", title: "Card, UPI or net banking", detail: "You start straight away" },
  { value: "transfer", title: "Bank transfer", detail: "You start once it reaches us" },
] as const satisfies readonly { value: PayWay; title: string; detail: string }[];

const QUESTION = "How would you like to pay?";

/** A ring, solid with a small eye once it is the one. */
function Dot({ isOn }: { readonly isOn: boolean }) {
  return (
    <View
      className={cn(
        "h-5 w-5 items-center justify-center rounded-full border-1.5",
        isOn ? "border-primary bg-primary" : "border-strong",
      )}
    >
      {isOn ? <View className="h-2 w-2 rounded-full bg-surface" /> : null}
    </View>
  );
}

export interface PayWaysProps {
  readonly value: PayWay;
  readonly onChange: (way: PayWay) => void;
}

/** Online or by a bank transfer, on the plan's ivory card (APlans): what each needs, before the one button that pays. */
export function PayWays({ value, onChange }: PayWaysProps) {
  const arrowKeys = useArrowKeys("radio");
  return (
    <View className="gap-2">
      <Text variant="label" weight="bold" tone="primary">
        {QUESTION}
      </Text>
      <View role="radiogroup" accessibilityLabel={QUESTION} {...arrowKeys}>
        {WAYS.map((way) => (
          <Pressable
            key={way.value}
            role="radio"
            aria-checked={way.value === value}
            accessibilityLabel={`${way.title}. ${way.detail}`}
            onPress={() => onChange(way.value)}
            className={cn(
              "min-h-15.5 flex-row items-center gap-3.5 border-t border-subtle py-2 active:opacity-70",
              focusRingStyles,
            )}
            testID={`pay-by-${way.value}`}
          >
            <Dot isOn={way.value === value} />
            <View className="min-w-0 flex-1">
              <Text weight="bold" tone="primary" className="text-md">
                {way.title}
              </Text>
              <Text tone="muted" className="text-sm">
                {way.detail}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

import { View } from "react-native";

import { cn, Text } from "@ampm/ui";

export interface Bar {
  readonly key: string;
  readonly label: string;
  /** What it comes to, as it stands at the end of the line: "5", "₹42 L", "16.1%". */
  readonly value: string;
  /** This row as a share of the longest one, 0 to 1. */
  readonly fraction: number;
  /** The value read out, where its short form would sound odd: "₹42,00,000" for "₹42 L". */
  readonly spoken?: string | undefined;
  /** Short of what it should be: its value in gold, which says so too ("16.1%, under"). */
  readonly isShort?: boolean | undefined;
}

export interface BarsProps {
  readonly bars: readonly Bar[];
  /** Values of a few letters, amounts or words, need more of the line than counts do. */
  readonly hasLongValues?: boolean | undefined;
  readonly testID?: string | undefined;
}

interface BarRowProps {
  readonly bar: Bar;
  readonly hasLongValues: boolean;
}

/** One row: what it counts, a bar on its track, the value. It reads as one element: "Website: 5". */
function BarRow({ bar, hasLongValues }: BarRowProps) {
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={`${bar.label}: ${bar.spoken ?? bar.value}`}
      className="flex-row items-center gap-3.5"
      testID={`bar-${bar.key}`}
    >
      <Text tone="primary" className="w-28 shrink-0 text-md md:w-40">
        {bar.label}
      </Text>
      <View className="h-5.5 min-w-0 flex-1 overflow-hidden rounded-r bg-track">
        <View
          className="h-full rounded-r bg-brand"
          // The bar's length is the number itself: a percentage computed from it.
          style={{ width: `${bar.fraction * 100}%` }}
        />
      </View>
      <Text
        weight="semibold"
        tone={bar.isShort ? "accent" : "primary"}
        className={cn("shrink-0 text-right text-md tabular-nums", hasLongValues ? "w-24" : "w-9")}
      >
        {bar.value}
      </Text>
    </View>
  );
}

/**
 * Numbers side by side as gold bars, each a share of the longest, what they count at the left and the number at the
 * right (AReports).
 *
 *   <Bars bars={[{ key: "website", label: "Website", value: "5", fraction: 1 }]} />
 *   <Bars hasLongValues bars={[{ key: "paid", label: "Paid", value: "₹42 L", fraction: 0.6 }]} />
 */
export function Bars({ bars, hasLongValues = false, testID }: BarsProps) {
  return (
    // Over a whole page the longest bar would run far from its label, and say no more for it.
    <View accessibilityRole="list" className="w-full max-w-3xl gap-3" testID={testID}>
      {bars.map((bar) => (
        <BarRow key={bar.key} bar={bar} hasLongValues={hasLongValues} />
      ))}
    </View>
  );
}

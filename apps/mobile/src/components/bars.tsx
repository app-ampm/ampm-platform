import { View } from "react-native";

import { cn, Text } from "@ampm/ui";

export interface Bar {
  readonly key: string;
  readonly label: string;
  /** What it comes to, as it stands at the bar's end: "5", "₹42 L", "16.1%". */
  readonly value: string;
  /** This row as a share of the longest one, 0 to 1. */
  readonly fraction: number;
  /** The value read out, where its short form would sound odd: "₹42,00,000" for "₹42 L". */
  readonly spoken?: string | undefined;
  /** Short of what it should be: in gold ink, and `value` says so too ("16.1%, under"). */
  readonly isShort?: boolean | undefined;
}

export interface BarsProps {
  readonly bars: readonly Bar[];
  /** Values of a few letters, amounts or words, need more of the line than counts do. */
  readonly hasLongValues?: boolean | undefined;
  readonly testID?: string | undefined;
}

/** The longest bar's share of its line, in per cent, so the value after it always has room (Admin-Reports). */
const LONGEST = { count: 78, words: 50 } as const;

/** One row: what it counts, a bar, the value. It reads as one element: "Website: 5". */
function BarRow({ bar, longest }: { readonly bar: Bar; readonly longest: number }) {
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={`${bar.label}: ${bar.spoken ?? bar.value}`}
      className="min-h-10 flex-row items-center gap-3.5"
      testID={`bar-${bar.key}`}
    >
      <Text weight="bold" className="w-28 shrink-0 text-md md:w-36">
        {bar.label}
      </Text>
      <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
        <View
          className={cn(
            "h-5.5 min-w-1 rounded-r-xs",
            bar.isShort ? "bg-internal-edge" : "bg-highlight-deep",
          )}
          // The bar's length is the number itself: a percentage computed from it.
          style={{ width: `${bar.fraction * longest}%` }}
        />
        <Text weight="extrabold" className="shrink-0 tabular-nums">
          {bar.value}
        </Text>
      </View>
    </View>
  );
}

/**
 * Numbers side by side as bars in deep peacock (Admin-Reports), each a share of the longest.
 *
 *   <Bars bars={[{ key: "website", label: "Website", value: "5", fraction: 1 }]} />
 *   <Bars hasLongValues bars={[{ key: "paid", label: "Paid", value: "₹42 L", fraction: 0.6 }]} />
 */
export function Bars({ bars, hasLongValues = false, testID }: BarsProps) {
  const longest = hasLongValues ? LONGEST.words : LONGEST.count;
  return (
    // Over a whole page the longest bar would run far from its label, and say no more for it.
    <View accessibilityRole="list" className="w-full max-w-3xl" testID={testID}>
      {bars.map((bar) => (
        <BarRow key={bar.key} bar={bar} longest={longest} />
      ))}
    </View>
  );
}

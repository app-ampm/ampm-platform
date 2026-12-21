import { View } from "react-native";

import { Text } from "@ampm/ui";

export interface FunnelBar {
  readonly key: string;
  readonly label: string;
  readonly count: number;
  /** This row as a share of the longest one, 0 to 1. */
  readonly fraction: number;
}

/** The longest bar's share of its line, so the number after it always has room (Admin-Reports). */
const LONGEST = 78;

/** One row: what it counts, a bar, the number. It reads as one element: "Website: 5". */
function BarRow({ bar }: { readonly bar: FunnelBar }) {
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={`${bar.label}: ${bar.count}`}
      className="min-h-10 flex-row items-center gap-3.5"
      testID={`funnel-bar-${bar.key}`}
    >
      <Text weight="bold" className="w-28 shrink-0 text-md md:w-36">
        {bar.label}
      </Text>
      <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
        <View
          className="h-5.5 min-w-1 rounded-r-xs bg-highlight-deep"
          // The bar's length is the number itself: a percentage computed from the count.
          style={{ width: `${bar.fraction * LONGEST}%` }}
        />
        <Text weight="extrabold" className="tabular-nums">
          {String(bar.count)}
        </Text>
      </View>
    </View>
  );
}

/**
 * Counts side by side as bars in deep peacock (Admin-Reports), each a share of the longest.
 *
 *   <FunnelBars bars={[{ key: "website", label: "Website", count: 5, fraction: 1 }]} />
 */
export function FunnelBars({ bars }: { readonly bars: readonly FunnelBar[] }) {
  return (
    <View accessibilityRole="list">
      {bars.map((bar) => (
        <BarRow key={bar.key} bar={bar} />
      ))}
    </View>
  );
}

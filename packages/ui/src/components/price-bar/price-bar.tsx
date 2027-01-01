import { View } from "react-native";

import { formatAmount, type ClientAmount } from "@ampm/core";

import { cn } from "../../lib/cn";
import { MoneyText } from "../money-text";
import { Text } from "../text";

/** The parts' colours in their order, on ivory; every part after the fourth shares the last one. */
const FILLS = [
  "bg-brand",
  "bg-strong",
  // Gold, which ivory has no name for.
  "on-night bg-brand",
  "bg-field-edge",
] as const;

const LAST_FILL = "bg-waiting";

const fillAt = (index: number): string => FILLS[index] ?? LAST_FILL;

export interface PricePart {
  readonly key: string;
  readonly label: string;
  /** What of: "80 × ₹18,000". */
  readonly detail?: string | undefined;
  readonly amount: ClientAmount;
}

export interface PriceBarProps {
  readonly parts: readonly PricePart[];
  /** Off for a price that only stands to be read, on a panel or the page (AOldVersion): the lines alone. */
  readonly hasBar?: boolean | undefined;
  readonly testID?: string | undefined;
}

/** What each part takes of the price, as one bar. The lines under it say the same in figures. */
function Bar({ parts, testID }: Pick<PriceBarProps, "parts" | "testID">) {
  return (
    <View aria-hidden className="h-4 flex-row gap-1" testID={testID ? `${testID}-bar` : undefined}>
      {parts.map(({ key, amount }, index) =>
        amount.minor > 0 ? (
          <View
            key={key}
            className={cn("rounded-xs", fillAt(index))}
            // Each part is as wide as its share of the price: a measure, not a style.
            style={{ flexGrow: amount.minor, flexBasis: 0 }}
          />
        ) : null,
      )}
    </View>
  );
}

function Line({ part, fill }: { readonly part: PricePart; readonly fill: string | null }) {
  const { label, detail, amount } = part;
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={[label, detail, formatAmount(amount)].filter(Boolean).join(", ")}
      className="flex-row flex-wrap items-start gap-x-3.5 border-t border-subtle py-3"
    >
      {fill ? <View aria-hidden className={cn("mt-1 h-3.5 w-3.5 rounded-xs", fill)} /> : null}
      {/* At a large text size what it is keeps 144, and the amount goes to the next line. */}
      <View className="min-w-36 flex-1">
        <Text weight="bold" tone="primary" className="text-md">
          {label}
        </Text>
        {detail ? (
          <Text tone="muted" className="text-sm">
            {detail}
          </Text>
        ) : null}
      </View>
      <MoneyText amount={amount} variant="body" weight="bold" className="ml-auto text-base" />
    </View>
  );
}

/**
 * A price and what it is made of, on an ivory card (AProposal): one bar, each part as wide as its share, and under it
 * a line for each in the same order and colour. A price of one part has only its line.
 *
 *   <PriceBar parts={[{ key: "rooms", label: "Rooms", detail: "80 × ₹18,000", amount }, …]} />
 */
export function PriceBar({ parts, hasBar = true, testID }: PriceBarProps) {
  const isSplit = hasBar && parts.length > 1;
  return (
    <View className="gap-3.5" testID={testID}>
      {isSplit ? <Bar parts={parts} testID={testID} /> : null}
      <View role="list" className={isSplit ? "" : "border-b border-subtle"}>
        {parts.map((part, index) => (
          <Line key={part.key} part={part} fill={isSplit ? fillAt(index) : null} />
        ))}
      </View>
    </View>
  );
}

import type { ReactNode } from "react";
import { View } from "react-native";

import { cn, Text } from "@ampm/ui";

export interface FactRow {
  readonly key: string;
  readonly label: string;
  /** What it is; null shows a dash and is read as "not given". */
  readonly value: string | null;
  /** A quieter line under the value. */
  readonly detail?: string | undefined;
  /** Whether it is there to be copied: an account number, a reference. */
  readonly isCopied?: boolean | undefined;
  /** At the end of the row: a chip, a link. */
  readonly trailing?: ReactNode;
  /** Under the fact: what may be done about it. */
  readonly below?: ReactNode;
}

export interface FactRowsProps {
  readonly items: readonly FactRow[];
  /** The label over the fact, for a narrow panel (Admin-Inbox's side card). */
  readonly isStacked?: boolean | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

interface FactLineProps {
  readonly item: FactRow;
  readonly isFirst: boolean;
  readonly isStacked: boolean;
}

function FactLine({ item, isFirst, isStacked }: FactLineProps) {
  const { label, value, detail, isCopied, trailing, below } = item;
  return (
    <View
      role="listitem"
      className={cn("gap-2 py-2.5", isFirst ? "pt-0.5" : "border-t border-subtle")}
      testID={`fact-${item.key}`}
    >
      <View className="flex-row items-center gap-3">
        <View
          accessible
          accessibilityLabel={[`${label}: ${value ?? "not given"}`, detail]
            .filter(Boolean)
            .join(", ")}
          className={cn("min-w-0 flex-1", isStacked ? "" : "flex-row items-baseline gap-3.5")}
        >
          <Text
            weight="semibold"
            tone="muted"
            className={cn("text-md", isStacked ? "" : "w-24 shrink-0 md:w-28")}
          >
            {label}
          </Text>
          <View className={cn("min-w-0", isStacked ? "" : "flex-1")}>
            <Text weight="bold" selectable={isCopied}>
              {value ?? "—"}
            </Text>
            {detail ? (
              <Text tone="muted" className="text-md">
                {detail}
              </Text>
            ) : null}
          </View>
        </View>
        {trailing}
      </View>
      {below}
    </View>
  );
}

/**
 * Facts one under another with a line between: a quiet label at the left, the fact in bold beside it
 * (Admin-Account's "Hotel discovery", Admin-Lead's "About"). Each reads as one element ("Paid: …").
 * What has happened, by date, is a `FactList` instead.
 *
 *   <FactRows items={[{ key: "email", label: "Email", value: lead.email }]} />
 */
export function FactRows({ items, isStacked = false, className, testID }: FactRowsProps) {
  return (
    <View accessibilityRole="list" className={cn("flex-col", className)} testID={testID}>
      {items.map((item, index) => (
        <FactLine key={item.key} item={item} isFirst={index === 0} isStacked={isStacked} />
      ))}
    </View>
  );
}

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
  /** Shorter labels, for facts on a panel at the side (AClient, ARateCard). */
  readonly isNarrow?: boolean | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

interface FactLineProps {
  readonly item: FactRow;
  readonly isStacked: boolean;
  readonly isNarrow: boolean;
}

/** A word this long, an email mostly, asks for more of the line than a day or a price does. */
const LONG_WORD = 16;
const hasLongWord = (value: string | null): boolean =>
  (value ?? "").split(/\s/).some((word) => word.length >= LONG_WORD);

function FactLine({ item, isStacked, isNarrow }: FactLineProps) {
  const { label, value, detail, isCopied, trailing, below } = item;
  return (
    <View role="listitem" className="gap-2 border-t border-subtle py-3" testID={`fact-${item.key}`}>
      <View className="flex-row items-center gap-3">
        <View
          accessible
          accessibilityLabel={[`${label}: ${value ?? "not given"}`, detail]
            .filter(Boolean)
            .join(", ")}
          className={cn(
            "min-w-0 flex-1",
            isStacked ? "" : "flex-row flex-wrap items-baseline gap-x-5",
          )}
        >
          <Text
            tone="muted"
            className={cn(
              "text-md",
              !isStacked && "w-28 shrink-0",
              !isStacked && !isNarrow && "md:w-40",
            )}
          >
            {label}
          </Text>
          {/* Where the line has no room for it beside its label, a fact goes under it rather than break in a word. */}
          <View
            className={cn(
              "min-w-0",
              !isStacked && "shrink grow",
              !isStacked && (hasLongWord(value) ? "basis-48" : "basis-28"),
            )}
          >
            <Text tone="primary" className="text-md" selectable={isCopied}>
              {value ?? "—"}
            </Text>
            {detail ? (
              <Text variant="bodySmall" className="lg:text-sm">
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
 * Facts one under another, ruled above, between and below: a quiet label at the left, the fact beside it
 * (APlan's "Hotel discovery", ALead's "What he wants"). Each reads as one element ("Paid: …").
 * What has happened, by date, is a `FactList` instead.
 *
 *   <FactRows items={[{ key: "email", label: "Email", value: lead.email }]} />
 */
export function FactRows({
  items,
  isStacked = false,
  isNarrow = false,
  className,
  testID,
}: FactRowsProps) {
  return (
    <View
      accessibilityRole="list"
      className={cn("flex-col border-b border-subtle", className)}
      testID={testID}
    >
      {items.map((item) => (
        <FactLine key={item.key} {...{ item, isStacked, isNarrow }} />
      ))}
    </View>
  );
}

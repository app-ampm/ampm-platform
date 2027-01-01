import type { ReactNode } from "react";
import { View } from "react-native";

import { Columns, useLayoutAt } from "@ampm/ui";

export interface PageColumnsProps {
  /** What the page is about, its parts one under another. */
  readonly main: ReactNode;
  /** What to do about it, and what stands beside it; null where there is nothing to do, as an empty part would still take its room on a phone. */
  readonly side: ReactNode;
  /** What is only there to be read: under the side at a desk, last of all on a phone. */
  readonly foot?: ReactNode;
  /** The two widths against each other: 1.4 to 1 unless a board has them otherwise. */
  readonly ratio?: number | undefined;
  /** `wide` (72 apart) on a client's page, `close` (48) on the team's. */
  readonly look?: "wide" | "close" | undefined;
  /** On a phone what there is to do comes before the rest (APlan, AEnded). */
  readonly isSideFirst?: boolean | undefined;
  /** From where they stand beside each other: `xl` (1280) where the main one holds a table with many columns. */
  readonly at?: "lg" | "xl" | undefined;
  /**
   * With a `side` of null, and no `foot`, the main one takes the whole width, where a desk otherwise keeps the side's room. For a side
   * that can come later: `main` stays as it is, with what is open in it.
   */
  readonly isWholeAlone?: boolean | undefined;
  readonly testID?: string | undefined;
}

/**
 * A page in two columns, as the boards set nearly all of them: its parts at the left, 48 apart, and at the right what
 * there is to do about it. A phone has them one under another.
 *
 *   <PageColumns main={<Section title="Your enquiries">…</Section>} side={<Panel tone="ivory" title="…">…</Panel>} />
 */
export function PageColumns({
  main,
  side,
  foot,
  ratio = 1.4,
  look = "wide",
  isSideFirst = false,
  at = "lg",
  isWholeAlone = false,
  testID,
}: PageColumnsProps) {
  const isStacked = !useLayoutAt(at);
  return (
    <Columns
      ratios={[ratio, 1]}
      at={at}
      gap={look === "wide" ? 18 : 12}
      stackedGap={9}
      align="start"
      isLastFirst={isSideFirst}
      testID={testID}
    >
      <View className="gap-9 lg:gap-12">
        {main}
        {foot && isStacked && isSideFirst ? <View className="gap-6">{foot}</View> : null}
      </View>
      {side || !(isStacked || isWholeAlone) ? (
        <View className="gap-6">
          {side}
          {isStacked && isSideFirst ? null : foot}
        </View>
      ) : null}
    </Columns>
  );
}

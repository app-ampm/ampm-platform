import { useState, type ReactNode } from "react";

import { Columns, SegmentedControl, Stack, useLayoutAt } from "@ampm/ui";

interface Half {
  readonly value: string;
  /** What it is called on a phone, where it is chosen. */
  readonly label: string;
  /** How many there are of what it shows. */
  readonly badge?: number | undefined;
  /** How much of a desk's width it takes, beside the other's. */
  readonly ratio: number;
  readonly content: ReactNode;
}

export interface HalvesProps {
  /** Left and right at a desk; a phone opens on the first. */
  readonly halves: readonly [Half, Half];
  readonly testID: string;
}

/**
 * Two halves of one page: side by side at a desk, and below that one of them, chosen over it, for a long list would hide
 * what lies under it.
 *
 *   <Halves halves={[{ value: "waiting", label: "No room yet", ratio: 1, content: … }, …]} testID="rooming-half" />
 */
export function Halves({ halves, testID }: HalvesProps) {
  const isDesk = useLayoutAt("lg");
  const [first, second] = halves;
  const [shown, setShown] = useState(first.value);
  if (isDesk) {
    return (
      <Columns ratios={[first.ratio, second.ratio]} gap={4.5} align="start">
        {halves.map(({ value, content }) => (
          <Stack key={value}>{content}</Stack>
        ))}
      </Columns>
    );
  }
  return (
    <Stack gap={4.5}>
      <SegmentedControl
        accessibilityLabel="What to show"
        options={halves.map(({ value, label, badge }) => ({ value, label, badge }))}
        value={shown}
        onChange={setShown}
        fullWidth
        testID={testID}
      />
      {(shown === second.value ? second : first).content}
    </Stack>
  );
}

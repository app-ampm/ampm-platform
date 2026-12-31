import { insideCounts, type FunctionCheckIns } from "@ampm/core";
import { Card, ProgressBar, Text } from "@ampm/ui";

import { insideShare, insideWords, notYetWords, ofWords, othersWords } from "./check-ins.format";

export interface DoorCountProps {
  readonly entry: FunctionCheckIns;
  readonly now: Date;
}

/** How many are in, as large as an arm's length asks for. */
function Count({ entry }: Pick<DoorCountProps, "entry">) {
  const { expected, inside } = insideCounts(entry);
  if (expected === 0) {
    return (
      <Text variant="heading" accessibilityRole="none" className="pt-2">
        {insideWords(entry)}
      </Text>
    );
  }
  return (
    <>
      <Text variant="stat" className="pt-2 text-6.5xl lg:text-7xl">
        {String(inside)}
      </Text>
      <Text tone="primary">{ofWords(entry)}</Text>
      <ProgressBar
        value={insideShare(entry)}
        label={entry.function.name}
        valueText={insideWords(entry)}
        className="mt-3.5"
      />
    </>
  );
}

/**
 * How full a function is by who came in, the one main thing of the page that checks guests in (ADoorCheck, D-422).
 *
 *   <DoorCount entry={sangeet} now={now} />
 */
export function DoorCount({ entry, now }: DoorCountProps) {
  const { function: fn } = entry;
  const beside = [othersWords(entry), notYetWords(fn, now)].filter((line) => line !== null);
  return (
    <Card
      tone="ivory"
      padding="none"
      className="gap-1 px-5 py-6 md:px-9 md:py-8"
      testID="door-card"
    >
      <Text variant="subheading" aria-level={2}>
        {[fn.name, fn.venue].filter(Boolean).join(", ")}
      </Text>
      <Count entry={entry} />
      {beside.map((line) => (
        <Text key={line} tone="primary" className="pt-3 text-md">
          {line}
        </Text>
      ))}
    </Card>
  );
}

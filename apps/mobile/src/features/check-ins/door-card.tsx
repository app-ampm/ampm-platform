import type { FunctionCheckIns } from "@ampm/core";
import { Card, ProgressBar, Text } from "@ampm/ui";

import { insideShare, insideWords, notYetWords, othersWords } from "./check-ins.format";

export interface DoorCardProps {
  readonly entry: FunctionCheckIns;
  readonly now: Date;
}

/**
 * How full one function is, beside something else that a page is about (D-422): who is in, of those who said yes. The page
 * that checks them in has it large (`DoorCount`).
 *
 *   <DoorCard entry={sangeet} now={now} />
 */
export function DoorCard({ entry, now }: DoorCardProps) {
  const { function: fn } = entry;
  const words = insideWords(entry);
  const beside = [othersWords(entry), notYetWords(fn, now)].filter((line) => line !== null);
  return (
    <Card padding="none" className="gap-3 p-5 md:px-8 md:py-7" testID="door-card">
      <Text className="text-md">{fn.name}</Text>
      <Text variant="heading" accessibilityRole="header">
        {words}
      </Text>
      <ProgressBar value={insideShare(entry)} label={fn.name} valueText={words} />
      {beside.map((line) => (
        <Text key={line} className="text-md">
          {line}
        </Text>
      ))}
    </Card>
  );
}

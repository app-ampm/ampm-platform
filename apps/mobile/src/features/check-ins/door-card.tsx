import type { ReactNode } from "react";

import type { FunctionCheckIns } from "@ampm/core";
import { Card, functionLook, ProgressBar, Stack, Text } from "@ampm/ui";

import { insideShare, insideWords, notYetWords, othersWords } from "./check-ins.format";

export interface DoorCardProps {
  readonly entry: FunctionCheckIns;
  readonly now: Date;
  /** Under the count: a way to the page. */
  readonly children?: ReactNode;
  readonly className?: string | undefined;
}

/**
 * How full one function is, in its own colour: who is in, of those who said yes (board Team-FindGuest, D-422).
 *
 *   <DoorCard entry={sangeet} now={now} />
 */
export function DoorCard({ entry, now, children, className }: DoorCardProps) {
  const { function: fn } = entry;
  const words = insideWords(entry);
  const beside = [othersWords(entry), notYetWords(fn, now)].filter((line) => line !== null);
  return (
    <Card
      tone={functionLook({ key: fn.typeKey }).tone}
      className={className ?? "gap-3 rounded-2xl p-4.5 md:rounded-3xl md:p-6"}
      testID="door-card"
    >
      <Stack gap={1}>
        <Text weight="extrabold">{fn.name}</Text>
        <Text variant="heading" accessibilityRole="header" className="text-2xl">
          {words}
        </Text>
      </Stack>
      <ProgressBar value={insideShare(entry)} size="lg" label={fn.name} valueText={words} />
      {beside.map((line) => (
        <Text key={line} weight="bold">
          {line}
        </Text>
      ))}
      {children}
    </Card>
  );
}

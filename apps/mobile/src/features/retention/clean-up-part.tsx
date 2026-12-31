import type { ReactNode } from "react";

import { Checkbox, Section, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { WaitingWords } from "@/components/waiting-words";

import type { Choice } from "./use-choice";

export interface CleanUpPartProps {
  readonly title: string;
  /** What a yes takes away, and how long AMPM keeps it. */
  readonly intro: string;
  /** How many wait for an answer: gold, beside the title. */
  readonly toDecide: number;
  /** What waits, and the answers under it. */
  readonly children: ReactNode;
  readonly testID: string;
}

/**
 * One kind of what AMPM kept long enough, straight on the page: what a yes takes away, what waits, and the answers.
 *
 *   <CleanUpPart title="Old leads" intro="Clears who asked. We keep them for 24 months." toDecide={2} testID="…">
 *     <TickRows rows={rows} choice={choice} />
 *   </CleanUpPart>
 */
export function CleanUpPart({ title, intro, toDecide, children, testID }: CleanUpPartProps) {
  return (
    <Section
      title={title}
      trailing={toDecide > 0 ? <WaitingWords>{`${toDecide} to decide`}</WaitingWords> : undefined}
      testID={testID}
    >
      <Stack gap={5}>
        <Text tone="muted">{intro}</Text>
        {children}
      </Stack>
    </Section>
  );
}

export interface TickRow {
  readonly id: string;
  /** Whose it is: a wedding, a lead, a hotel's form. */
  readonly label: string;
  /** How much of it goes, and since when it waits. */
  readonly line: string;
  readonly testID: string;
}

export interface TickRowsProps {
  readonly rows: readonly TickRow[];
  readonly choice: Choice;
}

/**
 * What waits, a box to tick for each, ruled as every list on a page is.
 *
 *   <TickRows rows={[{ id, label: "Kapoor & Shah", line: "240 guests. Due by 1 March 2027", testID }]} choice={choice} />
 */
export function TickRows({ rows, choice }: TickRowsProps) {
  return (
    <RowList>
      {rows.map(({ id, label, line, testID }) => (
        <Checkbox
          key={id}
          checked={choice.has(id)}
          onCheckedChange={(on) => choice.toggle(id, on)}
          label={label}
          description={line}
          className="border-t border-subtle py-2.5"
          testID={testID}
        />
      ))}
    </RowList>
  );
}

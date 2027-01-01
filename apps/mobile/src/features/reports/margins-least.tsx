import type { ReactNode } from "react";

import type { MarginReport, MarginReportRow } from "@ampm/core";
import { InternalPanel, Section, Text } from "@ampm/ui";

import { Bars } from "@/components/bars";

import { marginFinding, marginNote } from "./report-findings";
import { marginBars } from "./report-views";

export interface MarginsLeastProps {
  readonly summary: MarginReport["summary"];
  readonly rows: readonly MarginReportRow[];
  /** At the right of the title: the way to the whole report. */
  readonly trailing?: ReactNode;
  readonly testID: string;
}

/**
 * The weddings that leave AMPM the least, those under its target with their share in gold, behind the lock that says
 * only the team sees them.
 *
 *   <MarginsLeast summary={summary} rows={items} trailing={open} testID="report-card-margins" />
 */
export function MarginsLeast({ summary, rows, trailing, testID }: MarginsLeastProps) {
  const bars = marginBars(rows, summary.target);
  const note = marginNote(summary);
  return (
    <Section title={marginFinding(summary)} trailing={trailing} testID={testID}>
      {bars.length > 0 ? (
        <InternalPanel look="page">
          <Bars bars={bars} hasLongValues />
        </InternalPanel>
      ) : null}
      {note ? <Text className="text-md">{note}</Text> : null}
    </Section>
  );
}

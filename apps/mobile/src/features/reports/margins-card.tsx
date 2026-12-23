import type { ReactNode } from "react";

import type { MarginReport, MarginReportRow } from "@ampm/core";
import { InternalPanel } from "@ampm/ui";

import { Bars } from "@/components/bars";
import { NumbersNote } from "@/components/numbers-note";
import { Panel } from "@/components/panel";

import { marginFinding, marginNote } from "./report-findings";
import { marginBars } from "./report-views";

export interface MarginsCardProps {
  readonly summary: MarginReport["summary"];
  readonly rows: readonly MarginReportRow[];
  readonly trailing: ReactNode;
}

/**
 * The weddings that leave AMPM the least (Admin-Reports), those under its target in gold ink, inside the panel that
 * says only the team sees them.
 *
 *   <MarginsCard summary={summary} rows={items} trailing={open} />
 */
export function MarginsCard({ summary, rows, trailing }: MarginsCardProps) {
  const bars = marginBars(rows, summary.target);
  const note = marginNote(summary);
  return (
    <Panel
      title={marginFinding(summary)}
      trailing={trailing}
      className="grow"
      testID="report-card-margins"
    >
      {bars.length > 0 ? (
        <InternalPanel>
          <Bars bars={bars} hasLongValues />
        </InternalPanel>
      ) : null}
      {note ? <NumbersNote>{note}</NumbersNote> : null}
    </Panel>
  );
}

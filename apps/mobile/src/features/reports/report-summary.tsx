import type { ReactNode } from "react";

import { Bars } from "@/components/bars";
import { NumbersNote } from "@/components/numbers-note";
import { Panel } from "@/components/panel";

import type { ReportView } from "./report-views";

export interface ReportSummaryProps<Summary> {
  readonly view: ReportView<Summary>;
  readonly summary: Summary;
  /** At the right of the title: the way to the whole report. */
  readonly trailing?: ReactNode;
  readonly testID: string;
}

/**
 * What a report comes to (Admin-Reports): titled with what its numbers show, with the numbers as bars and the rest in
 * a note.
 *
 *   <ReportSummary view={ANSWERS_VIEW} summary={summary} testID="report-summary" />
 */
export function ReportSummary<Summary>({
  view,
  summary,
  trailing,
  testID,
}: ReportSummaryProps<Summary>) {
  const note = view.note(summary);
  return (
    <Panel title={view.finding(summary)} trailing={trailing} className="grow" testID={testID}>
      <Bars bars={view.bars(summary)} hasLongValues={view.hasLongValues} />
      {note ? <NumbersNote>{note}</NumbersNote> : null}
    </Panel>
  );
}

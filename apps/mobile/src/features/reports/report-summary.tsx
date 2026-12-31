import type { ReactNode } from "react";

import { Section, Text } from "@ampm/ui";

import { Bars } from "@/components/bars";

import type { ReportView } from "./report-views";

export interface ReportSummaryProps<Summary> {
  readonly view: ReportView<Summary>;
  readonly summary: Summary;
  /** At the right of the title: the way to the whole report. */
  readonly trailing?: ReactNode;
  readonly testID: string;
}

/**
 * What a report comes to (AReports): titled with what its numbers show, with the numbers as bars and the rest in a
 * line under them.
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
    <Section title={view.finding(summary)} trailing={trailing} testID={testID}>
      <Bars bars={view.bars(summary)} hasLongValues={view.hasLongValues} />
      {note ? <Text className="text-md">{note}</Text> : null}
    </Section>
  );
}

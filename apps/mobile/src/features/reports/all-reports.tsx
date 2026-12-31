import type { WeddingReport } from "@ampm/policy";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";

import { LeadsReport } from "./leads-report";
import { ReportPlace } from "./report-place";

/** How many are drawn at the left, the leads' report among them for whoever has it. */
const DRAWN = 2;
/** The board's columns, 1.6 to 1: bars need more of the page than words do. */
const RATIO = 1.6;

/** The rest of them as rows, each titled with what it found. */
function OtherReports({ reports }: { readonly reports: readonly WeddingReport[] }) {
  return (
    <Panel title="Other reports" testID="other-reports">
      <RowList>
        {reports.map((report) => (
          <ReportPlace key={report} report={report} isDrawn={false} />
        ))}
      </RowList>
    </Panel>
  );
}

export interface AllReportsProps {
  /** The reports the person may run: one they may not would only be refused. */
  readonly runs: readonly WeddingReport[];
  /** Those they may keep as a file. */
  readonly keeps: readonly WeddingReport[];
  readonly runsFunnel: boolean;
}

/**
 * The reports a person has (AReports): the first drawn at the left, the others as rows at the right, each saying what
 * its numbers show and opening all of it.
 *
 *   <AllReports runs={runs} keeps={keeps} runsFunnel={runsFunnel} />
 */
export function AllReports({ runs, keeps, runsFunnel }: AllReportsProps) {
  const drawn = runs.slice(0, runsFunnel ? DRAWN - 1 : DRAWN);
  const others = runs.slice(drawn.length);
  const main = (
    <>
      {runsFunnel ? <LeadsReport /> : null}
      {drawn.map((report) => (
        <ReportPlace key={report} report={report} isDrawn />
      ))}
    </>
  );
  const side = (
    <>
      {others.length > 0 ? <OtherReports reports={others} /> : null}
      {keeps.length > 0 ? (
        <NotePanel
          icon="lock"
          title="What a report’s file leaves out"
          text="Health notes, ID papers and bank details are never in one. Every download is written down."
          testID="reports-left-out"
        />
      ) : null}
    </>
  );
  const hasSide = others.length > 0 || keeps.length > 0;
  return (
    <PageColumns
      look="close"
      ratio={RATIO}
      main={main}
      side={hasSide ? side : null}
      testID="report-columns"
    />
  );
}

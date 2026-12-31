import type { WeddingReport } from "@ampm/policy";
import { Select, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";

import { ALL_ASKED, canBeAboutOne, type ReportAsk } from "./report-ask";
import { DAYS, STATES, WEDDINGS } from "./report-choices";
import { WeddingPick } from "./wedding-pick";

export interface ReportFilterRowProps {
  readonly report: WeddingReport;
  readonly ask: ReportAsk;
  readonly onAsk: (ask: ReportAsk) => void;
}

/** How far back, for what was asked of hotels. */
function DaysPick({ ask, onAsk }: ReportFilterRowProps) {
  return (
    <Select
      look="pill"
      label="Asked"
      value={ask.days}
      isOn={ask.days !== ALL_ASKED.days}
      options={DAYS}
      onChange={(days) => onAsk({ ...ask, days })}
      sheetTitle="How far back?"
      testID="report-days"
    />
  );
}

function StatePick({ ask, onAsk }: ReportFilterRowProps) {
  return (
    <Select
      look="pill"
      label="Answers"
      value={ask.state}
      isOn={ask.state !== ALL_ASKED.state}
      options={STATES}
      onChange={(state) => onAsk({ ...ask, state })}
      sheetTitle="Which answers?"
      testID="report-state"
    />
  );
}

/** Which weddings, which of their answers, and one of them alone. */
function WeddingPicks(props: ReportFilterRowProps) {
  const { report, ask, onAsk } = props;
  return (
    <>
      <Select
        look="pill"
        label="Weddings"
        value={ask.weddings}
        isOn={ask.weddings !== ALL_ASKED.weddings}
        options={WEDDINGS}
        // The one that was picked may not be among the others.
        onChange={(weddings) => onAsk({ ...ask, weddings, projectId: null })}
        sheetTitle="Which weddings?"
        testID="report-weddings"
      />
      {report === "answers" ? <StatePick {...props} /> : null}
      {canBeAboutOne(report) ? (
        <WeddingPick
          of={ask.weddings}
          value={ask.projectId}
          onChange={(projectId) => onAsk({ ...ask, projectId })}
        />
      ) : null}
    </>
  );
}

/**
 * What narrows a report, over it: which weddings, one of them alone, which answers, or which days a request was made.
 * One row of picks at a desk, and on a phone a row that moves sideways.
 *
 *   <ReportFilterRow report="answers" ask={ask} onAsk={setAsk} />
 */
export function ReportFilterRow(props: ReportFilterRowProps) {
  const isWide = useLayoutAt("md");
  return (
    <ListTools isRolling={!isWide}>
      {props.report === "hotel-requests" ? <DaysPick {...props} /> : <WeddingPicks {...props} />}
    </ListTools>
  );
}

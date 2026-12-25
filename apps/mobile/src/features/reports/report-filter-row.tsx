import { use } from "react";

import type { WeddingReport } from "@ampm/policy";
import { Row } from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

import { ChoiceSwitch } from "./choice-switch";
import type { ReportAsk } from "./report-ask";
import { DAYS, STATES, WEDDINGS } from "./report-choices";
import { ReportPicks } from "./report-picks";
import { WeddingPick } from "./wedding-pick";

export interface ReportFilterRowProps {
  readonly report: WeddingReport;
  readonly ask: ReportAsk;
  readonly onAsk: (ask: ReportAsk) => void;
}

/**
 * What narrows a report, over it: which weddings, one of them alone, which answers, or which days a request was made.
 *
 *   <ReportFilterRow report="answers" ask={ask} onAsk={setAsk} />
 */
export function ReportFilterRow({ report, ask, onAsk }: ReportFilterRowProps) {
  const isNewLook = use(TeamLookContext) !== null;
  if (isNewLook) return <ReportPicks report={report} ask={ask} onAsk={onAsk} />;
  if (report === "hotel-requests") {
    return (
      <ChoiceSwitch
        label="How far back"
        choices={DAYS}
        value={ask.days}
        onChange={(days) => onAsk({ ...ask, days })}
        testID="report-days"
      />
    );
  }
  return (
    <Row gap={3} wrap align="end">
      <ChoiceSwitch
        label="Which weddings"
        choices={WEDDINGS}
        value={ask.weddings}
        // The one that was picked may not be among the others.
        onChange={(weddings) => onAsk({ ...ask, weddings, projectId: null })}
        testID="report-weddings"
      />
      {report === "answers" ? (
        <ChoiceSwitch
          label="Which answers"
          choices={STATES}
          value={ask.state}
          onChange={(state) => onAsk({ ...ask, state })}
          testID="report-state"
        />
      ) : null}
      {report === "answers" || report === "vendors" ? (
        <WeddingPick
          of={ask.weddings}
          value={ask.projectId}
          onChange={(projectId) => onAsk({ ...ask, projectId })}
        />
      ) : null}
    </Row>
  );
}

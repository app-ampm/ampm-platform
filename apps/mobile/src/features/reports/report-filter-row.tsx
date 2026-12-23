import type { AnswerReportState, ReportWeddings } from "@ampm/core";
import type { WeddingReport } from "@ampm/policy";
import { Row } from "@ampm/ui";

import { FUNNEL_WINDOWS, funnelWindowLabel } from "@/features/sales/lead-funnel";

import { ChoiceSwitch, type Choice } from "./choice-switch";
import type { ReportAsk } from "./report-ask";
import { WeddingPick } from "./wedding-pick";

const WEDDINGS: readonly Choice<ReportWeddings>[] = [
  { value: "current", label: "Under way" },
  { value: "finished", label: "Finished" },
  { value: "all", label: "All" },
];

const STATES: readonly Choice<AnswerReportState>[] = [
  { value: "all", label: "All" },
  { value: "waiting", label: "Waiting" },
  { value: "late", label: "Late" },
  { value: "answered", label: "Answered" },
];

const DAYS = FUNNEL_WINDOWS.map((value) => ({ value, label: funnelWindowLabel(value) }));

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

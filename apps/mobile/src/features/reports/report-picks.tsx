import { ScrollRow, Select, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";

import { ALL_ASKED } from "./report-ask";
import { DAYS, STATES, WEDDINGS } from "./report-choices";
import type { ReportFilterRowProps } from "./report-filter-row";
import { WeddingPick } from "./wedding-pick";

/** The picks a report knows: how far back for what was asked of hotels, else which weddings and which of their answers. */
function Picks({ report, ask, onAsk }: ReportFilterRowProps) {
  if (report === "hotel-requests") {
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
      {report === "answers" ? (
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
      ) : null}
      {report === "answers" || report === "vendors" ? (
        <WeddingPick
          look="pill"
          of={ask.weddings}
          value={ask.projectId}
          onChange={(projectId) => onAsk({ ...ask, projectId })}
        />
      ) : null}
    </>
  );
}

/**
 * What narrows a report, in the team's new look: one row of picks at a desk, and on a phone a row that moves sideways.
 *
 *   <ReportPicks report="answers" ask={ask} onAsk={setAsk} />
 */
export function ReportPicks(props: ReportFilterRowProps) {
  const isWide = useLayoutAt("md");
  if (isWide) {
    return (
      <ListTools>
        <Picks {...props} />
      </ListTools>
    );
  }
  return (
    <ScrollRow bleeds accessibilityLabel="What the report is about">
      <Picks {...props} />
    </ScrollRow>
  );
}

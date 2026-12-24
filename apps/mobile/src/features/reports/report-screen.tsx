import { useMemo, useState, type ComponentType, type ReactNode } from "react";

import type { ReportFilters } from "@ampm/api-client";
import type { WeddingReport } from "@ampm/policy";
import { Button, EmptyState, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { useBackTo } from "@/navigation/use-back-to";

import { AnswersReport } from "./answers-report";
import { BudgetsReport } from "./budgets-report";
import { HotelRequestsReport } from "./hotel-requests-report";
import { MarginsReport } from "./margins-report";
import { ALL_ASKED, filtersFor } from "./report-ask";
import { ReportFilterRow } from "./report-filter-row";
import { REPORT_NAMES, REPORTS_HREF } from "./report-names";
import { ReportsFrame } from "./reports-frame";
import { useKeepReport } from "./use-keep-report";
import { useReportPermissions } from "./use-report-permissions";
import { VendorsReport } from "./vendors-report";
import { WeddingsReport } from "./weddings-report";

const BODIES: Readonly<Record<WeddingReport, ComponentType<{ readonly filters: ReportFilters }>>> =
  {
    weddings: WeddingsReport,
    answers: AnswersReport,
    budgets: BudgetsReport,
    margins: MarginsReport,
    vendors: VendorsReport,
    "hotel-requests": HotelRequestsReport,
  };

interface KeepButtonProps {
  readonly report: WeddingReport;
  readonly filters: ReportFilters;
}

function KeepButton({ report, filters }: KeepButtonProps) {
  const { keep, isKeeping } = useKeepReport();
  return (
    <Button
      variant="secondary"
      icon="download"
      loading={isKeeping}
      onPress={() => keep(report, filters)}
      testID="report-download"
    >
      Download
    </Button>
  );
}

export interface ReportScreenProps {
  /** Null for an address that names none. */
  readonly report: WeddingReport | null;
  readonly tabBar?: ReactNode;
}

/**
 * One report over the weddings (TW-83, D-342): what narrows it, what it comes to, and its rows, with a file of them
 * for whoever may keep one.
 *
 *   <ReportScreen report="budgets" tabBar={<AppTabBar />} />
 */
export function ReportScreen({ report, tabBar }: ReportScreenProps) {
  const back = useBackTo(REPORTS_HREF);
  const { keeps } = useReportPermissions();
  const [ask, setAsk] = useState(ALL_ASKED);
  // The days are counted when they are chosen, so the report is not asked for again as the clock moves.
  const filters = useMemo(() => (report ? filtersFor(report, ask, new Date()) : {}), [report, ask]);
  const isKept = report !== null && keeps.includes(report);
  const Body = report ? BODIES[report] : null;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title={report ? REPORT_NAMES[report].title : "Report"}
          subtitle={report ? REPORT_NAMES[report].line : undefined}
          onBack={back}
          actions={isKept ? <KeepButton report={report} filters={filters} /> : undefined}
        />
      }
      testID="report"
    >
      {report && Body ? (
        <ReportsFrame isTheirs={({ runs }) => runs?.includes(report) ?? false}>
          {() => (
            <Stack gap={4.5}>
              <ReportFilterRow report={report} ask={ask} onAsk={setAsk} />
              <Body filters={filters} />
            </Stack>
          )}
        </ReportsFrame>
      ) : (
        <EmptyState
          title="There’s no such report"
          description="Go back to see the ones you have."
          testID="report-unknown"
        />
      )}
    </Screen>
  );
}

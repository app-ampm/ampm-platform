import { use, useMemo, useState, type ComponentType, type ReactNode } from "react";

import type { ReportFilters } from "@ampm/api-client";
import type { WeddingReport } from "@ampm/policy";
import { Button, EmptyState, Screen, ScreenHeader, Stack, useLayoutAt } from "@ampm/ui";

import { TeamListHeader } from "@/components/team-list-header";
import { TeamLookContext } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";

import { AnswersReport } from "./answers-report";
import { BudgetsReport } from "./budgets-report";
import { ClosingReport } from "./closing-report";
import { FunctionsReport } from "./functions-report";
import { GuestsReport } from "./guests-report";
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
    guests: GuestsReport,
    budgets: BudgetsReport,
    margins: MarginsReport,
    vendors: VendorsReport,
    functions: FunctionsReport,
    closing: ClosingReport,
    "hotel-requests": HotelRequestsReport,
  };

interface KeepButtonProps {
  readonly report: WeddingReport;
  readonly filters: ReportFilters;
}

/** A phone in the team's new look has it round, beside the title. */
function KeepButton({ report, filters }: KeepButtonProps) {
  const { keep, isKeeping } = useKeepReport();
  const isPhone = !useLayoutAt("md");
  const isRound = use(TeamLookContext) !== null && isPhone;
  return (
    <Button
      variant={isRound ? "night" : "secondary"}
      size={isRound ? "sm" : "md"}
      icon="download"
      accessibilityLabel={isRound ? "Download" : undefined}
      loading={isKeeping}
      onPress={() => keep(report, filters)}
      testID="report-download"
    >
      {isRound ? undefined : "Download"}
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
  const Header = use(TeamLookContext) === null ? ScreenHeader : TeamListHeader;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <Header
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

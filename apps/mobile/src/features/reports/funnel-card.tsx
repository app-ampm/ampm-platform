import { useLeadFunnel } from "@ampm/api-client";
import type { LeadFunnelView } from "@ampm/core";

import { statusBars } from "@/features/sales/lead-funnel";
import { convertedFinding, leadsNote } from "@/features/sales/lead-funnel-words";
import { statusLabel } from "@/features/sales/sales.format";

import { ReportCardFrame } from "./report-card-frame";
import { ReportOpen } from "./report-open";
import { ReportSummary } from "./report-summary";
import type { ReportView } from "./report-views";

const TITLE = "Where leads come from";
const TEST_ID = "report-card-leads";

const FUNNEL_VIEW: ReportView<LeadFunnelView> = {
  total: ({ total }) => total,
  finding: convertedFinding,
  note: leadsNote,
  bars: (funnel) =>
    statusBars(funnel).map(({ status, count, fraction }) => ({
      key: status,
      label: statusLabel(status),
      value: String(count),
      fraction,
    })),
};

/**
 * How far the leads have got, beside the reports over the weddings (Admin-Reports, AC-01.7); it opens the report of
 * its own.
 *
 *   {runsFunnel ? <FunnelCard /> : null}
 */
export function FunnelCard() {
  const { data: funnel, error, refetch } = useLeadFunnel();
  const open = <ReportOpen title={TITLE} href="/leads/funnel" testID="report-open-leads" />;
  return (
    <ReportCardFrame
      title={TITLE}
      none="No leads yet"
      error={error}
      onRetry={() => void refetch()}
      isLoading={!funnel}
      isEmpty={funnel?.total === 0}
      open={open}
      testID={TEST_ID}
    >
      {funnel ? (
        <ReportSummary view={FUNNEL_VIEW} summary={funnel} trailing={open} testID={TEST_ID} />
      ) : null}
    </ReportCardFrame>
  );
}

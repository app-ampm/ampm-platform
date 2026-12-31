import { View } from "react-native";

import { useLeadFunnel } from "@ampm/api-client";

import { LeadSources, LeadStages } from "@/features/sales/lead-funnel-sections";

import { DrawnReport } from "./drawn-report";
import { ReportOpen } from "./report-open";

const TITLE = "Where leads come from";
const FUNNEL_HREF = "/leads/funnel";

/**
 * How far the leads have got and what brought them, at the head of the reports over the weddings (AReports, AC-01.7);
 * it opens the report of its own.
 *
 *   {runsFunnel ? <LeadsReport /> : null}
 */
export function LeadsReport() {
  const { data: funnel, error, refetch } = useLeadFunnel();
  const open = <ReportOpen title={TITLE} href={FUNNEL_HREF} testID="report-open-leads" />;
  return (
    <DrawnReport
      title={TITLE}
      none="No leads yet"
      error={error}
      onRetry={() => void refetch()}
      isLoading={!funnel}
      isEmpty={funnel?.total === 0}
      open={open}
      testID="report-card-leads"
    >
      {funnel ? (
        <View className="gap-9 lg:gap-12" testID="report-card-leads">
          <LeadStages view={funnel} trailing={open} />
          <LeadSources view={funnel} />
        </View>
      ) : null}
    </DrawnReport>
  );
}

import { Icon, ListItem } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { REPORTS_HREF } from "./report-names";
import { useReportPermissions } from "./use-report-permissions";

/**
 * The way from Finance to the reports on a phone, which has no menu of an area's pages. Nothing for a role that has
 * none, or while weddings are switched off.
 *
 *   {isPhone ? <ReportsDoor /> : null}
 */
export function ReportsDoor() {
  const link = usePageLink();
  const { runs = [] } = useReportPermissions();
  if (runs.length === 0) return null;
  return (
    <ListItem
      tone="night"
      title="Reports"
      subtitle="What the numbers say about our weddings"
      leading={<Icon name="clipboard" />}
      showChevron
      {...link(REPORTS_HREF)}
      testID="finance-reports"
    />
  );
}

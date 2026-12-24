import { Icon, ListItem } from "@ampm/ui";

import { useReportPermissions } from "@/features/reports/use-report-permissions";
import { usePageLink } from "@/navigation/use-page-link";

/**
 * The way from Finance to the accountant's file on a phone, which has no menu of an area's pages. Nothing for whoever
 * may not take it, or while weddings are switched off.
 *
 *   {isPhone ? <BooksDoor /> : null}
 */
export function BooksDoor() {
  const link = usePageLink();
  const { takesBooks } = useReportPermissions();
  if (!takesBooks) return null;
  return (
    <ListItem
      tone="night"
      title="For the accountant"
      subtitle="Every invoice, payment and cost"
      leading={<Icon name="rupee" />}
      showChevron
      {...link("/finance/books")}
      testID="finance-books"
    />
  );
}

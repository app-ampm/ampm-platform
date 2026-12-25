import { useVendorReport, type ReportFilters } from "@ampm/api-client";
import type { VendorReportRow } from "@ampm/core";
import { Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { vendorHref } from "@/features/vendors/vendors.format";
import { WHOLE_WEDDING } from "@/features/wedding-budget/budget.format";

import { ReportBody } from "./report-body";
import { BILLS, bringsText, vendorRowChip } from "./report-rows";
import { ReportSummary } from "./report-summary";
import { VENDORS_VIEW } from "./report-views";
import { TwoLineCell } from "./two-line-cell";

const COLUMNS: readonly DataTableColumn<VendorReportRow>[] = [
  {
    key: "vendor",
    header: "Vendor",
    width: 180,
    grow: true,
    render: ({ vendor, category }) => <TwoLineCell title={vendor.name} detail={category} />,
  },
  {
    key: "wedding",
    header: "Wedding",
    width: 180,
    render: (row) => (
      <Text numberOfLines={2}>{`${row.wedding.name}, ${row.function ?? WHOLE_WEDDING}`}</Text>
    ),
  },
  {
    key: "status",
    header: "Now",
    width: 190,
    render: (row) => <StatusMark {...vendorRowChip(row)} />,
  },
  { key: "brings", header: "Brought", width: 140, render: (row) => <Text>{bringsText(row)}</Text> },
  {
    key: "bills",
    header: "Bills",
    width: 120,
    render: ({ payment }) => <Text>{BILLS[payment]}</Text>,
  },
];

const wordsOf = (row: VendorReportRow): string =>
  [
    row.vendor.name,
    row.category,
    `for ${row.wedding.name}, ${row.function ?? WHOLE_WEDDING}`,
    vendorRowChip(row).label,
    `brought: ${bringsText(row)}`,
    `bills: ${BILLS[row.payment]}`,
  ].join(", ");

/**
 * Who works on the weddings, on which paper, and what they still bring (TW-83, §5.16 "Vendor selection, contracts,
 * deliverables, payments"). Each opens the vendor's own page, for the one who keeps the vendors is on few weddings.
 *
 *   <VendorsReport filters={{ weddings: "current" }} />
 */
export function VendorsReport({ filters }: { readonly filters: ReportFilters }) {
  return (
    <ReportBody
      report="vendors"
      result={useVendorReport(filters)}
      total={VENDORS_VIEW.total}
      columns={COLUMNS}
      keyOf={({ id }) => id}
      wordsOf={wordsOf}
      hrefOf={({ vendor }) => vendorHref(vendor.id)}
      opensIn="vendors"
    >
      {(summary) => <ReportSummary view={VENDORS_VIEW} summary={summary} testID="report-summary" />}
    </ReportBody>
  );
}

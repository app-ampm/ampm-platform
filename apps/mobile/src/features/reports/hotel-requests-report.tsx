import { useHotelRequestReport, type ReportFilters } from "@ampm/api-client";
import { formatShortDay, indiaDay, type HotelRequestReportRow } from "@ampm/core";
import { Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { enquiryHref } from "@/features/consultancy-admin/queue-filter";

import { ReportBody } from "./report-body";
import { offerText, replyText, requestRowChip } from "./report-rows";
import { ReportSummary } from "./report-summary";
import { HOTEL_REQUESTS_VIEW } from "./report-views";
import { TwoLineCell } from "./two-line-cell";

const NOBODY = "Nobody yet";
const sentDay = ({ sentAt }: HotelRequestReportRow): string =>
  formatShortDay(indiaDay(new Date(sentAt)), new Date());

const COLUMNS: readonly DataTableColumn<HotelRequestReportRow>[] = [
  {
    key: "client",
    header: "Client",
    width: 165,
    grow: true,
    render: ({ client, hotel }) => <TwoLineCell title={client} detail={hotel} />,
  },
  {
    key: "sent",
    header: "Asked",
    width: 80,
    render: (row) => <Text className="tabular-nums">{sentDay(row)}</Text>,
  },
  {
    key: "status",
    header: "Now",
    width: 170,
    render: (row) => <StatusMark {...requestRowChip(row)} />,
  },
  {
    key: "holder",
    header: "Looked after by",
    width: 130,
    render: ({ holder }) => <Text>{holder ?? NOBODY}</Text>,
  },
  {
    key: "reply",
    header: "First answer",
    width: 110,
    render: (row) => <Text>{replyText(row)}</Text>,
  },
  {
    key: "offer",
    header: "Price offered",
    width: 190,
    render: (row) => <Text className="tabular-nums">{offerText(row)}</Text>,
  },
];

const wordsOf = (row: HotelRequestReportRow): string =>
  [
    `${row.client} asked ${row.hotel} on ${sentDay(row)}`,
    requestRowChip(row).label,
    `looked after by ${row.holder ?? NOBODY.toLowerCase()}`,
    `first answer: ${replyText(row)}`,
    row.offer ? `price offered: ${offerText(row)}` : "no price offered yet",
  ].join(", ");

/**
 * What clients asked of hotels, and what became of it (TW-83, §5.16 "Hotel shortlist, enquiries, site visits, ...").
 *
 *   <HotelRequestsReport filters={{ from: "2026-01-01" }} />
 */
export function HotelRequestsReport({ filters }: { readonly filters: ReportFilters }) {
  return (
    <ReportBody
      report="hotel-requests"
      result={useHotelRequestReport(filters)}
      total={HOTEL_REQUESTS_VIEW.total}
      columns={COLUMNS}
      keyOf={({ id }) => id}
      wordsOf={wordsOf}
      hrefOf={({ id }) => enquiryHref(id, null)}
      opensIn="enquiries"
    >
      {(summary) => (
        <ReportSummary view={HOTEL_REQUESTS_VIEW} summary={summary} testID="report-summary" />
      )}
    </ReportBody>
  );
}

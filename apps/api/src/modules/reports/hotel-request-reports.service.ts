import { Injectable } from "@nestjs/common";
import {
  indiaDay,
  type HotelRequestReport,
  type HotelRequestReportFilters,
  type HotelRequestReportQuery,
  type HotelRequestReportRow,
  type Money,
  type ReportFile,
} from "@ampm/core";

import { toClientMoney, toInternalMoney } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { EnquiryReports, type ReportedEnquiry } from "../consultancy/enquiry-report.service.js";
import { finance, internal, inWords, open, rupees, type ReportColumn } from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";
import {
  capped,
  countWhere,
  pageOf,
  ROWS_AND_ONE,
  usual,
  type WholeReport,
} from "./report-rows.js";

const HOUR_MS = 3_600_000;

/** A row of the file: what the page shows, and what AMPM agreed with the hotel for whoever may take that. */
interface FileRow {
  readonly row: HotelRequestReportRow;
  /** RESTRICTED-FINANCE: never in the row itself. */
  readonly agreed: Money | null;
}

const COLUMNS: readonly ReportColumn<FileRow>[] = [
  open("Client", ({ row }) => row.client),
  open("Wedding", ({ row }) => row.wedding?.name ?? ""),
  open("Hotel", ({ row }) => row.hotel),
  open("Sent on", ({ row }) => indiaDay(new Date(row.sentAt))),
  internal("Status", ({ row }) => inWords(row.status)),
  internal("How it ended", ({ row }) => (row.outcome ? inWords(row.outcome) : "")),
  internal("Held by", ({ row }) => row.holder ?? ""),
  internal("Hours to first reply", ({ row }) => row.hoursToReply?.toString() ?? ""),
  internal("Visits held", ({ row }) => String(row.visits.held)),
  internal("Next visit", ({ row }) => (row.visits.next ? indiaDay(new Date(row.visits.next)) : "")),
  open("Offered (INR)", ({ row }) => (row.offer ? rupees(row.offer.amount) : "")),
  open("Offer accepted", ({ row }) => (row.offer ? (row.offer.isAccepted ? "Yes" : "No") : "")),
  finance("Agreed with the hotel (INR)", ({ agreed }) => (agreed ? rupees(agreed) : "")),
  internal("Booking steps", ({ row }) => String(row.steps.total)),
  internal("Steps done", ({ row }) => String(row.steps.done)),
  internal("Steps late", ({ row }) => String(row.steps.late)),
];

/** What clients asked of hotels and what became of it (TW-83, §5.16 "Hotel shortlist, enquiries, …", D-342). */
@Injectable()
export class HotelRequestReports {
  constructor(
    private readonly enquiries: EnquiryReports,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    { cursor, limit, ...filters }: HotelRequestReportQuery,
  ): Promise<HotelRequestReport> {
    const { rows, truncated } = await this.sent(principal, access, filters);
    const now = new Date();
    const items = rows.flatMap((enquiry) => rowsOf(enquiry, now));
    const report: WholeReport<HotelRequestReportRow, HotelRequestReport["summary"]> = {
      rows: items,
      summary: sumsOf(items),
      truncated,
    };
    return pageOf(report, ({ id }) => id, { cursor, limit });
  }

  async file(
    principal: Principal,
    access: Access,
    filters: HotelRequestReportFilters,
  ): Promise<ReportFile> {
    const { rows, truncated } = await this.sent(principal, access, filters);
    const now = new Date();
    const lines = rows.flatMap((enquiry) =>
      rowsOf(enquiry, now).map((row): FileRow => ({ row, agreed: agreedOn(enquiry) })),
    );
    const taken = { report: "hotel-requests" as const, filters, columns: COLUMNS };
    return this.exports.take(principal, taken, { rows: lines, truncated });
  }

  private async sent(principal: Principal, access: Access, filters: HotelRequestReportFilters) {
    return capped(await this.enquiries.sent(principal, access, filters, ROWS_AND_ONE));
  }
}

function agreedOn({ proposals: [offer] }: ReportedEnquiry): Money | null {
  return offer ? toInternalMoney(offer.internalTotalAmount) : null;
}

/** One enquiry as its row, or none for one its client never sent. */
function rowsOf(enquiry: ReportedEnquiry, now: Date): HotelRequestReportRow[] {
  const { id, client, project: wedding, hotel, sentAt, status, outcome, holder } = enquiry;
  if (status === "draft") return [];
  const [offer] = enquiry.proposals;
  const next = enquiry.siteVisits.find(
    (visit) => visit.status !== "completed" && visit.scheduledAt >= now,
  );
  const hoursToReply = enquiry.repliedAt && hoursBetween(sentAt, enquiry.repliedAt);
  return [
    {
      ...{ id, client, wedding, hotel, status, outcome, holder, hoursToReply },
      sentAt: sentAt.toISOString(),
      visits: {
        held: countWhere(enquiry.siteVisits, (visit) => visit.status === "completed"),
        next: next?.scheduledAt.toISOString() ?? null,
      },
      offer: offer
        ? {
            amount: toClientMoney(offer.clientTotalAmount),
            isAccepted: offer.status === "accepted",
          }
        : null,
      steps: stepsOf(enquiry.milestones, now),
    },
  ];
}

const hoursBetween = (from: Date, to: Date): number =>
  Math.max(0, Math.round((to.getTime() - from.getTime()) / HOUR_MS));

const stepsOf = (
  steps: ReportedEnquiry["milestones"],
  now: Date,
): HotelRequestReportRow["steps"] => ({
  total: steps.length,
  done: countWhere(steps, ({ status }) => status === "done"),
  // Late from its own moment, whether or not the sweep that marks it overdue has run since.
  late: countWhere(
    steps,
    ({ status, dueAt }) => status !== "done" && dueAt !== null && dueAt < now,
  ),
});

const isBooked = ({ status, outcome }: HotelRequestReportRow): boolean =>
  status === "confirmed" || outcome === "booked";

const sumsOf = (rows: readonly HotelRequestReportRow[]): HotelRequestReport["summary"] => ({
  requests: rows.length,
  visited: countWhere(rows, ({ visits }) => visits.held > 0),
  offered: countWhere(rows, ({ offer }) => offer !== null),
  accepted: countWhere(rows, ({ offer }) => offer?.isAccepted === true),
  booked: countWhere(rows, isBooked),
  usualHoursToReply: usual(rows.flatMap(({ hoursToReply }) => hoursToReply ?? [])),
});

import { Injectable } from "@nestjs/common";
import { addDays, indiaMoment, type HotelRequestReportFilters } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { recordScope } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { EnquiryInsightsRepository } from "./enquiry-insights.repository.js";
import { EnquiryReportRepository, type EnquiryReportRow } from "./enquiry-report.repository.js";

/** An enquiry with all a report says of it, as it is stored: its proposal's two amounts among them. */
export type ReportedEnquiry = Omit<EnquiryReportRow, "events"> & {
  readonly client: string;
  readonly hotel: string;
  readonly holder: string | null;
  readonly sentAt: Date;
  /** When the client first heard from AMPM about it; null until then. */
  readonly repliedAt: Date | null;
};

/** The days it was sent on, by India's calendar; an end that was not given is open. */
function sentOn({ from, to }: HotelRequestReportFilters): Prisma.DateTimeNullableFilter {
  return {
    not: null,
    ...(from ? { gte: indiaMoment(from, "00:00") } : {}),
    ...(to ? { lt: indiaMoment(addDays(to, 1), "00:00") } : {}),
  };
}

/**
 * What clients asked of hotels, for the report on it (TW-83, D-342): all of it, or a Project Manager's own weddings'.
 * It answers with rows as they are stored; the report shows them, and keeps back what AMPM agreed with the hotel.
 */
@Injectable()
export class EnquiryReports {
  constructor(
    private readonly enquiries: EnquiryReportRepository,
    private readonly insights: EnquiryInsightsRepository,
  ) {}

  async sent(
    principal: Principal,
    access: Access,
    filters: HotelRequestReportFilters,
    limit: number,
  ): Promise<ReportedEnquiry[]> {
    const { where } = recordScope(principal, access.scope);
    const rows = await this.enquiries.sent(where, sentOn(filters), limit);
    const [about, staff] = await Promise.all([
      this.insights.extrasFor(rows),
      this.enquiries.staffAmong(rows.flatMap(({ events }) => events.map(({ userId }) => userId))),
    ]);
    return rows.map(({ events, ...row }) => {
      const names = about.get(row.id);
      const reply = events.find(({ userId }) => staff.has(userId));
      return {
        ...row,
        client: names?.accountName ?? "",
        hotel: names?.hotelName ?? "",
        holder: names?.assignedUserName ?? null,
        sentAt: row.submittedAt ?? row.createdAt,
        repliedAt: reply?.occurredAt ?? null,
      };
    });
  }
}

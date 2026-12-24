import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { STAFF_VISIBLE_ENQUIRY } from "./enquiries.repository.js";

const REPORT_SELECT = {
  id: true,
  accountId: true,
  hotelId: true,
  assignedUserId: true,
  status: true,
  outcome: true,
  submittedAt: true,
  createdAt: true,
  project: { select: { id: true, name: true } },
  siteVisits: {
    where: { status: { not: "cancelled" }, deletedAt: null },
    orderBy: { scheduledAt: "asc" },
    select: { status: true, scheduledAt: true },
  },
  // The last version the client was shown; a draft is AMPM's own.
  proposals: {
    where: { status: { not: "draft" }, deletedAt: null },
    orderBy: { versionNumber: "desc" },
    take: 1,
    select: { status: true, clientTotalAmount: true, internalTotalAmount: true },
  },
  milestones: {
    where: { status: { not: "cancelled" }, deletedAt: null },
    select: { status: true, dueAt: true },
  },
  // What the client could read of it since they sent it, the first first.
  events: {
    where: { internalOnly: false, eventType: { not: "submitted" }, deletedAt: null },
    orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
    select: { userId: true, occurredAt: true },
  },
} as const satisfies Prisma.HotelEnquirySelect;

export type EnquiryReportRow = Prisma.HotelEnquiryGetPayload<{ select: typeof REPORT_SELECT }>;

/** Everything a report says of what clients asked of hotels, in one read (TW-83, D-342). */
@Injectable()
export class EnquiryReportRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those sent in a stretch of time, the newest first and no more than `limit`. */
  sent(
    scope: Prisma.HotelEnquiryWhereInput,
    submittedAt: Prisma.DateTimeNullableFilter,
    limit: number,
  ): Promise<EnquiryReportRow[]> {
    return this.prisma.hotelEnquiry.findMany({
      where: { AND: [scope, STAFF_VISIBLE_ENQUIRY, { submittedAt }], deletedAt: null },
      orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
      take: limit,
      select: REPORT_SELECT,
    });
  }

  /** Which of these people are AMPM's own (the recorded read shortcut, D-063): a client's own move is no reply. */
  async staffAmong(userIds: readonly string[]): Promise<ReadonlySet<string>> {
    const staff = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(userIds)] }, userType: "staff" },
      select: { id: true },
    });
    return new Set(staff.map(({ id }) => id));
  }
}

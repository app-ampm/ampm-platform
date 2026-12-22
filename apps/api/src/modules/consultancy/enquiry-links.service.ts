import { Injectable } from "@nestjs/common";
import type { WeddingAccountSetup } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { WeddingLink } from "../../db/wedding-link.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { STAFF_VISIBLE_ENQUIRY } from "./enquiries.repository.js";
import { ProposalApprovals } from "./proposal-approvals.service.js";

/** What linking an account's enquiries to a wedding moved. */
export interface LinkedEnquiries {
  readonly enquiryIds: string[];
  readonly bookingMilestones: number;
}

const day = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * What a wedding needs of hotel consultancy (GP-27, D-304): the account's enquiries that belong to no
 * wedding yet, and linking them, with their booking steps, to a new one. A client's unsent draft is their
 * own (D-227), so it is neither shown nor linked. Hotel names come from the hotels table, the recorded
 * cross-module read shortcut (D-063).
 */
@Injectable()
export class EnquiryLinks {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvals: ProposalApprovals,
  ) {}

  /** The account's enquiries that belong to no wedding, newest first. */
  async unlinked(accountId: string): Promise<WeddingAccountSetup["enquiries"]> {
    const rows = await this.prisma.hotelEnquiry.findMany({
      where: { AND: [STAFF_VISIBLE_ENQUIRY], accountId, projectId: null, deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, hotelId: true, status: true, dateFrom: true, dateTo: true },
    });
    const hotels = await this.prisma.hotel.findMany({
      where: { id: { in: rows.map((row) => row.hotelId) } },
      select: { id: true, name: true },
    });
    const names = new Map(hotels.map((hotel) => [hotel.id, hotel.name]));
    return rows.map(({ hotelId, dateFrom, dateTo, ...row }) => ({
      ...row,
      hotel: { id: hotelId, name: names.get(hotelId) ?? "" },
      dateFrom: day(dateFrom),
      dateTo: day(dateTo),
    }));
  }

  /**
   * Links the account's unlinked enquiries to a wedding, only those in `ids` when given, with every
   * booking step on them, and asks its family about the proposals already shared on them. Answers the ids it linked: one missing was another account's, a draft, or
   * already on a wedding.
   */
  async link(
    { accountId, projectId, ids, actorId }: WeddingLink,
    tx: Prisma.TransactionClient,
  ): Promise<LinkedEnquiries> {
    const data = { projectId, updatedBy: actorId };
    const rows = await tx.hotelEnquiry.updateManyAndReturn({
      where: {
        AND: [STAFF_VISIBLE_ENQUIRY],
        accountId,
        projectId: null,
        deletedAt: null,
        ...(ids ? { id: { in: [...ids] } } : {}),
      },
      data,
      select: { id: true },
    });
    const enquiryIds = rows.map((row) => row.id);
    const { count } = await tx.bookingMilestone.updateMany({
      where: { enquiryId: { in: enquiryIds }, deletedAt: null },
      data,
    });
    await this.approvals.enquiriesJoined(enquiryIds, projectId, actorId, tx);
    return { enquiryIds, bookingMilestones: count };
  }
}

import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { EnquiryWriteData } from "./enquiries.repository.js";

/** What a draft's rewrite sets: the request's details and services, never whose or which hotel it is. */
export type EnquiryDetailsWrite = Omit<
  EnquiryWriteData,
  "accountId" | "projectId" | "hotelId" | "requestedByUserId" | "status" | "submittedAt"
>;

/**
 * The writes on a client's draft enquiry (W5 slice 5c, D-227): rewrite it (and send it, on the wedding
 * it is for), or discard it.
 * Each is guarded to a live draft in its own WHERE, so a write that raced a send or a discard moves no
 * row (the caller reads 0 as "it moved on") rather than reopening or overwriting a sent enquiry.
 */
@Injectable()
export class EnquiryDraftsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async rewrite(
    id: string,
    details: EnquiryDetailsWrite,
    sent: Pick<EnquiryWriteData, "projectId"> | null,
    actorId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<number> {
    const { count } = await client.hotelEnquiry.updateMany({
      where: { id, status: "draft", deletedAt: null },
      data: {
        ...details,
        requestedServices: [...details.requestedServices],
        ...(sent ? { ...sent, status: "submitted", submittedAt: new Date() } : {}),
        updatedBy: actorId,
      },
    });
    return count;
  }

  /** The account's own draft, soft-deleted; 0 when there is no such draft (sent, discarded, another's). */
  async discard(id: string, accountId: string, actorId: string): Promise<number> {
    const { count } = await this.prisma.hotelEnquiry.updateMany({
      where: { id, accountId, status: "draft", deletedAt: null },
      data: { deletedAt: new Date(), updatedBy: actorId },
    });
    return count;
  }
}

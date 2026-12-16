import { Injectable } from "@nestjs/common";
import { HOTEL_INTAKE_RETENTION_BATCH, type HotelIntakeRetentionCategory } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import {
  purgedFiles,
  retentionWhere,
  tracedChallenge,
  tracedConsent,
  UNMASKED_PERSON,
} from "./hotel-intake-retention.rules.js";

/** A candidate request with what a category would clear on it. */
const candidateSelect = (category: HotelIntakeRetentionCategory, cutoff: Date) => {
  const files = purgedFiles(category, cutoff);
  return {
    id: true,
    reference: true,
    status: true,
    displayLabel: true,
    proposedName: true,
    createdAt: true,
    expiresAt: true,
    rejectedAt: true,
    revokedAt: true,
    mergedAt: true,
    hotel: { select: { name: true } },
    _count: {
      select: {
        people: { where: UNMASKED_PERSON },
        files: { where: files ?? { id: { in: [] } } },
        challenges: { where: tracedChallenge(cutoff) },
      },
    },
  } as const;
};

export type CandidateRow = Prisma.HotelInfoRequestGetPayload<{
  select: ReturnType<typeof candidateSelect>;
}>;

/** A file to purge: its row, and the document or photo that holds its bytes. */
export interface FileToPurge {
  readonly id: string;
  readonly documentId: string | null;
  readonly mediaId: string | null;
}

/** A person to mask, as the mask repository takes them. */
export interface RetainedPerson {
  readonly id: string;
  readonly requestId: string;
  readonly fullName: string;
  readonly phone: string;
  readonly removedAt: Date | null;
}

/**
 * The reads and writes of the hotel form's retention clean-ups (Slice 14c, D-201; plan decision 20): the
 * requests a category reaches with what it would clear, and, for one approved request, its files to purge,
 * its people to mask, and the clearing of its codes' and consents' traces.
 */
@Injectable()
export class HotelIntakeRetentionRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A category's candidates at a cutoff, oldest first, at most one batch. */
  candidates(category: HotelIntakeRetentionCategory, cutoff: Date): Promise<CandidateRow[]> {
    return this.prisma.hotelInfoRequest.findMany({
      where: retentionWhere(category, cutoff),
      orderBy: { createdAt: "asc" },
      take: HOTEL_INTAKE_RETENTION_BATCH,
      select: candidateSelect(category, cutoff),
    });
  }

  /** How many traced consents each of these requests holds. */
  async tracedConsents(requestIds: readonly string[], cutoff: Date): Promise<Map<string, number>> {
    const rows = await this.prisma.hotelInfoRequestConsent.findMany({
      where: { ...tracedConsent(cutoff), person: { requestId: { in: [...requestIds] } } },
      select: { person: { select: { requestId: true } } },
    });
    const counts = new Map<string, number>();
    for (const row of rows) {
      counts.set(row.person.requestId, (counts.get(row.person.requestId) ?? 0) + 1);
    }
    return counts;
  }

  /** Whether the request is still a candidate of the category (read again under its lock). */
  async stillDue(
    requestId: string,
    category: HotelIntakeRetentionCategory,
    cutoff: Date,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    const found = await tx.hotelInfoRequest.count({
      where: { id: requestId, ...retentionWhere(category, cutoff) },
    });
    return found > 0;
  }

  /** Locks the request's row, so a clean-up and a change to the request never cross. */
  async lock(requestId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT id FROM hotel_info_requests WHERE id = ${requestId}::uuid FOR UPDATE`;
  }

  /** The files the category purges on the request. */
  filesToPurge(
    requestId: string,
    category: HotelIntakeRetentionCategory,
    cutoff: Date,
  ): Promise<FileToPurge[]> {
    const files = purgedFiles(category, cutoff);
    if (!files) return Promise.resolve([]);
    return this.prisma.hotelInfoRequestFile.findMany({
      where: { requestId, ...files },
      select: { id: true, documentId: true, mediaId: true },
    });
  }

  /** Marks purged files deleted. */
  async markFilesPurged(
    ids: readonly string[],
    at: Date,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await tx.hotelInfoRequestFile.updateMany({
      where: { id: { in: [...ids] }, deletedAt: null },
      data: { deletedAt: at },
    });
    return result.count;
  }

  /** The request's people whose details are still held. */
  peopleToMask(requestId: string, tx: Prisma.TransactionClient): Promise<RetainedPerson[]> {
    return tx.hotelInfoRequestPerson.findMany({
      where: { requestId, ...UNMASKED_PERSON },
      select: { id: true, requestId: true, fullName: true, phone: true, removedAt: true },
    });
  }

  /**
   * Clears the traces older than the cutoff on the request: codes lose their claim, address and browser
   * (an open one, long expired, is retired after its claim is gone); consents lose their address.
   */
  async clearTraces(requestId: string, cutoff: Date, at: Date, tx: Prisma.TransactionClient) {
    const challenges = await tx.hotelInfoRequestChallenge.updateMany({
      where: { requestId, ...tracedChallenge(cutoff) },
      data: {
        claimedFullName: null,
        claimedDesignation: null,
        claimedPhone: null,
        claimedNoticeVersion: null,
        ipAddress: null,
        userAgent: null,
      },
    });
    await tx.hotelInfoRequestChallenge.updateMany({
      where: { requestId, createdAt: { lte: cutoff }, usedAt: null, retiredAt: null },
      data: { retiredAt: at },
    });
    const consents = await tx.hotelInfoRequestConsent.updateMany({
      where: { ...tracedConsent(cutoff), person: { requestId } },
      data: { ipAddress: null },
    });
    return challenges.count + consents.count;
  }
}

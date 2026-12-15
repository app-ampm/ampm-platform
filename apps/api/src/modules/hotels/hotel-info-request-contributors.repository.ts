import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** A contributor of a request as the staff remove check reads them. */
export interface ContributorToRemove {
  readonly id: string;
  readonly removedAt: Date | null;
}

/**
 * The people and sessions of a request as the staff review removes a contributor (plan §4.3): find one
 * person of the request, mark them removed — which frees their place among the request's `maxPeople` and,
 * with their ended sessions, bars the form's session guard — and end the sessions that carried them. The
 * hotel form's own repositories read these tables for the public flow; this one holds only the staff
 * writes, so the staff review stays within Module C's hotels module.
 */
@Injectable()
export class HotelInfoRequestContributorsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A person of this request; null when there is none, or it was deleted. */
  findOnRequest(
    requestId: string,
    personId: string,
    tx: Prisma.TransactionClient,
  ): Promise<ContributorToRemove | null> {
    return tx.hotelInfoRequestPerson.findFirst({
      where: { id: personId, requestId, deletedAt: null },
      select: { id: true, removedAt: true },
    });
  }

  /** Marks a contributor removed by a staff user. */
  async remove(
    personId: string,
    by: string,
    at: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.hotelInfoRequestPerson.update({
      where: { id: personId },
      data: { removedAt: at, removedBy: by, updatedBy: by },
      select: { id: true },
    });
  }

  /** The ids of a person's sessions that have not ended (the challenges that carry them). */
  async openSessionsOf(personId: string, tx: Prisma.TransactionClient): Promise<string[]> {
    const rows = await tx.hotelInfoRequestChallenge.findMany({
      where: { personId, sessionTokenHash: { not: null }, sessionEndedAt: null, deletedAt: null },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  /** Ends these sessions at `at`; one already ended keeps its end. */
  async endSessions(ids: readonly string[], at: Date, tx: Prisma.TransactionClient): Promise<void> {
    if (ids.length === 0) return;
    await tx.hotelInfoRequestChallenge.updateMany({
      where: { id: { in: [...ids] }, sessionEndedAt: null },
      data: { sessionEndedAt: at },
    });
  }
}

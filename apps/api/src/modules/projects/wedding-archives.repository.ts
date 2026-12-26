import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** A closed wedding, and when its family's time to read it ends. */
export interface WeddingReading {
  readonly id: string;
  readonly until: Date;
}

/** Closed and not archived; the sample wedding is nobody's, so nothing is asked about it. */
const STANDING = {
  status: "closed",
  archivedAt: null,
  deletedAt: null,
  isDemo: false,
} as const satisfies Prisma.WeddingProjectWhereInput;

/** What becomes of a wedding once it is closed (`wedding_projects`). Writes are inside the caller's transaction. */
@Injectable()
export class WeddingArchivesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async archive(id: string, at: Date, actorId: string, tx: Prisma.TransactionClient) {
    const archived = { archivedAt: at, archivedBy: actorId, updatedBy: actorId };
    await tx.weddingProject.update({ where: { id }, data: archived });
  }

  /** Its family reads it until then; an archived one is not archived any more. */
  async openUntil(id: string, until: Date, actorId: string, tx: Prisma.TransactionClient) {
    const open = { clientAccessUntil: until, archivedAt: null, archivedBy: null };
    await tx.weddingProject.update({ where: { id }, data: { ...open, updatedBy: actorId } });
  }

  /** Those whose family reads them to a moment in this time, the soonest first. */
  readUntilWithin(after: Date, upTo: Date): Promise<WeddingReading[]> {
    return this.readings({ gt: after, lte: upTo });
  }

  /** Those whose family has read them to the end. */
  readToTheEnd(now: Date): Promise<WeddingReading[]> {
    return this.readings({ lte: now });
  }

  /** The closed weddings of one of a family, those taken off it as it was archived among them, the latest first. */
  closedOf(userId: string) {
    const member = {
      userId,
      projectRole: "client_representative",
      OR: [{ status: "active", deletedAt: null }, { archivedAt: { not: null } }],
    } as const satisfies Prisma.ProjectMemberWhereInput;
    return this.prisma.weddingProject.findMany({
      where: { status: "closed", deletedAt: null, isDemo: false, members: { some: member } },
      orderBy: [{ dateFrom: "desc" }, { id: "desc" }],
      select: { id: true, name: true, status: true, clientAccessUntil: true, archivedAt: true },
    });
  }

  private async readings(until: Prisma.DateTimeNullableFilter): Promise<WeddingReading[]> {
    const rows = await this.prisma.weddingProject.findMany({
      where: { ...STANDING, clientAccessUntil: until },
      orderBy: [{ clientAccessUntil: "asc" }, { id: "asc" }],
      select: { id: true, clientAccessUntil: true },
    });
    return rows.flatMap(({ id, clientAccessUntil }) =>
      clientAccessUntil ? [{ id, until: clientAccessUntil }] : [],
    );
  }
}

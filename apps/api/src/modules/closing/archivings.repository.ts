import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const NAMED = { select: { name: true } } as const;

const ARCHIVING = {
  askedBy: true,
  askedAt: true,
  asker: NAMED,
  refusedAt: true,
  refusedReason: true,
  refuser: NAMED,
  againAt: true,
  againReason: true,
  opener: NAMED,
} as const satisfies Prisma.WeddingArchivingSelect;

export type ArchivingRow = Prisma.WeddingArchivingGetPayload<{ select: typeof ARCHIVING }>;

const NOT_REFUSED = { refusedBy: null, refusedAt: null, refusedReason: null } as const;
const NOT_ASKED = { askedBy: null, askedAt: null, ...NOT_REFUSED } as const;

/** Who did it, when and why. */
export interface WithWhy {
  readonly by: string;
  readonly at: Date;
  readonly reason: string;
}

/**
 * What was asked last about a closed wedding, and answered (`wedding_archivings`, D-429). Writes are inside the caller's
 * transaction, which holds the wedding.
 */
@Injectable()
export class ArchivingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(projectId: string, db: Tx = this.prisma): Promise<ArchivingRow | null> {
    return db.weddingArchiving.findUnique({ where: { projectId }, select: ARCHIVING });
  }

  /** Where each of these stands; one nothing was ever said about is left out. */
  async ofEach(projectIds: readonly string[]): Promise<ReadonlyMap<string, ArchivingRow>> {
    const rows = await this.prisma.weddingArchiving.findMany({
      where: { projectId: { in: [...projectIds] } },
      select: { projectId: true, ...ARCHIVING },
    });
    return new Map(rows.map(({ projectId, ...row }) => [projectId, row]));
  }

  /** Asking again leaves the last "not yet" behind. */
  async ask(projectId: string, by: string, at: Date, tx: Tx): Promise<void> {
    await this.save(projectId, { askedBy: by, askedAt: at, ...NOT_REFUSED }, tx);
  }

  async refuse(projectId: string, { by, at, reason }: WithWhy, tx: Tx): Promise<void> {
    const refused = { refusedBy: by, refusedAt: at, refusedReason: reason };
    await tx.weddingArchiving.update({ where: { projectId }, data: refused });
  }

  /** The family reads it again, so what was asked before is over. */
  async again(projectId: string, { by, at, reason }: WithWhy, tx: Tx): Promise<void> {
    const again = { againBy: by, againAt: at, againReason: reason };
    await this.save(projectId, { ...NOT_ASKED, ...again }, tx);
  }

  /** The wedding is open again: nothing of this is about it any more. */
  async forget(projectId: string, tx: Tx): Promise<void> {
    const nothing = { ...NOT_ASKED, againBy: null, againAt: null, againReason: null };
    await tx.weddingArchiving.updateMany({ where: { projectId }, data: nothing });
  }

  private async save(
    projectId: string,
    data: Omit<Prisma.WeddingArchivingUncheckedCreateInput, "projectId">,
    tx: Tx,
  ): Promise<void> {
    await tx.weddingArchiving.upsert({
      where: { projectId },
      update: data,
      create: { projectId, ...data },
    });
  }
}

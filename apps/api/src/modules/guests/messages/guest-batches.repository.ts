import { Injectable } from "@nestjs/common";
import type { GuestBatchesQuery, GuestMessageStatus } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const BATCH = {
  id: true,
  projectId: true,
  channel: true,
  side: true,
  language: true,
  unansweredOnly: true,
  othersRead: true,
  sendAt: true,
  askedBy: true,
  cancelledAt: true,
  createdAt: true,
  asker: { select: { id: true, name: true } },
  project: { select: { name: true } },
  invitation: {
    select: { id: true, title: true, invitationType: true, channels: true, status: true },
  },
  version: {
    select: {
      id: true,
      versionNumber: true,
      status: true,
      messageText: true,
      messageTextBride: true,
      messageTextGroom: true,
    },
  },
} as const satisfies Prisma.InvitationBatchSelect;

export type BatchRow = Prisma.InvitationBatchGetPayload<{ select: typeof BATCH }>;

/** How many of a batch's messages are at one place, and of those how many had their link opened since. */
export interface BatchTally {
  readonly batchId: string;
  readonly status: GuestMessageStatus;
  readonly homes: number;
  readonly opened: number;
}

export interface NewBatch extends Pick<
  BatchRow,
  "projectId" | "channel" | "side" | "language" | "unansweredOnly" | "othersRead" | "sendAt"
> {
  readonly invitationId: string;
  readonly invitationVersionId: string;
  /** Null for one AMPM's own schedule sends. */
  readonly askedBy: string | null;
  readonly householdIds: readonly string[];
}

/** Queries on `invitation_batches`. The caller has shown that it reaches the wedding they belong to. */
@Injectable()
export class GuestBatchesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** One page, the newest first: the ids are made in the order of time. */
  async list(
    projectId: string,
    { invitationId, cursor, limit }: GuestBatchesQuery,
  ): Promise<{ readonly rows: BatchRow[]; readonly nextCursor: string | null }> {
    const found = await this.prisma.invitationBatch.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(invitationId && { invitationId }),
        ...(cursor && { id: { lt: cursor } }),
      },
      orderBy: { id: "desc" },
      take: limit + 1,
      select: BATCH,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  find(projectId: string, id: string, tx: Tx = this.prisma): Promise<BatchRow | null> {
    return tx.invitationBatch.findFirst({
      where: { id, projectId, deletedAt: null },
      select: BATCH,
    });
  }

  /** One batch whatever its wedding, for the sending. */
  byId(id: string, tx: Tx = this.prisma): Promise<BatchRow | null> {
    return tx.invitationBatch.findFirst({ where: { id, deletedAt: null }, select: BATCH });
  }

  tally(batchIds: readonly string[]): Promise<BatchTally[]> {
    if (batchIds.length === 0) return Promise.resolve([]);
    const ids = Prisma.join(batchIds.map((id) => Prisma.sql`${id}::uuid`));
    return this.prisma.$queryRaw<BatchTally[]>`
      SELECT r.batch_id AS "batchId", r.status::text AS "status", count(*)::int AS "homes",
        (count(*) FILTER (WHERE t.last_accessed_at >= r.sent_at))::int AS "opened"
      FROM invitation_recipients r
      LEFT JOIN rsvp_tokens t ON t.id = r.rsvp_token_id
      WHERE r.batch_id IN (${ids}) AND r.deleted_at IS NULL
      GROUP BY r.batch_id, r.status`;
  }

  /** The batches with a message whose time has come, the first due first. */
  async due(now: Date): Promise<string[]> {
    const rows = await this.prisma.invitationBatch.findMany({
      where: {
        sendAt: { lte: now },
        cancelledAt: null,
        deletedAt: null,
        recipients: { some: { status: "waiting", deletedAt: null } },
      },
      orderBy: [{ sendAt: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }

  /** A batch with one message for each household. */
  async create({ householdIds, ...batch }: NewBatch, tx: Tx): Promise<string> {
    const { projectId, askedBy } = batch;
    const { id } = await tx.invitationBatch.create({
      data: { ...batch, createdBy: askedBy },
      select: { id: true },
    });
    await tx.invitationRecipient.createMany({
      data: householdIds.map((familyGroupId) => ({
        projectId,
        batchId: id,
        familyGroupId,
        channel: batch.channel,
        createdBy: askedBy,
      })),
    });
    return id;
  }

  async cancel(id: string, actorId: string, tx: Tx): Promise<void> {
    const data = { cancelledAt: new Date(), cancelledBy: actorId, updatedBy: actorId };
    await tx.invitationBatch.update({ where: { id }, data, select: { id: true } });
  }
}

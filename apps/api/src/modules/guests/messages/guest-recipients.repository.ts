import { Injectable } from "@nestjs/common";
import type {
  GuestMessageChannel,
  GuestMessageReason,
  GuestMessagesQuery,
  GuestMessageStatus,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const MESSAGE = {
  id: true,
  batchId: true,
  projectId: true,
  familyGroupId: true,
  guestId: true,
  channel: true,
  status: true,
  reason: true,
  sentAt: true,
  deliveredAt: true,
  guest: { select: { firstName: true, lastName: true, phone: true, whatsappNumber: true } },
  sender: { select: { id: true, name: true } },
  link: { select: { lastAccessedAt: true } },
  household: { select: { id: true, name: true, side: true, language: true, deletedAt: true } },
  batch: {
    select: { invitation: { select: { id: true, title: true, invitationType: true } } },
  },
} as const satisfies Prisma.InvitationRecipientSelect;

export type MessageRow = Prisma.InvitationRecipientGetPayload<{ select: typeof MESSAGE }>;

/** Where a message goes from here. What is not said stays as it is. */
export interface MessageStep {
  readonly status: GuestMessageStatus;
  readonly reason?: GuestMessageReason | null;
  readonly channel?: GuestMessageChannel;
  readonly guestId?: string;
  readonly rsvpTokenId?: string | null;
  readonly handedAt?: Date | null;
  readonly sentAt?: Date | null;
  readonly sentBy?: string | null;
  readonly deliveredAt?: Date | null;
}

/** Queries on `invitation_recipients`: one row for each household a batch goes to. */
@Injectable()
export class GuestRecipientsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One page: the newest batch first, and within it the homes in the order the batch was made in, by their names. The ids
   * are made in the order of time.
   */
  async list(
    projectId: string,
    { batchId, householdId, status, cursor, limit }: GuestMessagesQuery,
  ): Promise<{ readonly rows: MessageRow[]; readonly nextCursor: string | null }> {
    const found = await this.prisma.invitationRecipient.findMany({
      where: {
        projectId,
        deletedAt: null,
        ...(batchId && { batchId }),
        ...(householdId && { familyGroupId: householdId }),
        ...(status && { status }),
        ...(await this.after(projectId, cursor)),
      },
      orderBy: [{ batchId: "desc" }, { id: "asc" }],
      take: limit + 1,
      select: MESSAGE,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  /** What comes after the last of a page, also when that one has left the list since: somebody sent it by hand. */
  private async after(
    projectId: string,
    cursor: string | undefined,
  ): Promise<Prisma.InvitationRecipientWhereInput> {
    if (cursor === undefined) return {};
    const last = await this.prisma.invitationRecipient.findFirst({
      where: { id: cursor, projectId },
      select: { batchId: true },
    });
    if (!last) return { id: { in: [] } };
    const { batchId } = last;
    return { OR: [{ batchId: { lt: batchId } }, { batchId, id: { gt: cursor } }] };
  }

  find(projectId: string, id: string, tx: Tx = this.prisma): Promise<MessageRow | null> {
    return tx.invitationRecipient.findFirst({
      where: { id, projectId, deletedAt: null },
      select: MESSAGE,
    });
  }

  countAt(batchId: string, status: GuestMessageStatus, tx: Tx): Promise<number> {
    return tx.invitationRecipient.count({ where: { batchId, status, deletedAt: null } });
  }

  /** Where one message is, for the sending; null when there is none. */
  standing(id: string, tx: Tx = this.prisma) {
    return tx.invitationRecipient.findFirst({
      where: { id, deletedAt: null },
      select: { status: true, batch: { select: { cancelledAt: true } } },
    });
  }

  /**
   * Holds the next waiting messages of a batch until the transaction ends. Those another run has in hand are left to
   * it, so two never send one message.
   */
  claim(
    batchId: string,
    limit: number,
    tx: Tx,
  ): Promise<{ readonly id: string; readonly householdId: string }[]> {
    return tx.$queryRaw`
      SELECT id, family_group_id AS "householdId" FROM invitation_recipients
      WHERE batch_id = ${batchId}::uuid AND status = 'waiting' AND deleted_at IS NULL
      ORDER BY id LIMIT ${limit} FOR UPDATE SKIP LOCKED`;
  }

  /** Moves these messages, those alone that are at one of `from`; answers how many moved. */
  async move(
    where: Prisma.InvitationRecipientWhereInput,
    from: readonly GuestMessageStatus[],
    step: MessageStep,
    tx: Tx = this.prisma,
  ): Promise<number> {
    const { count } = await tx.invitationRecipient.updateMany({
      where: { AND: [where, { status: { in: [...from] }, deletedAt: null }] },
      data: { ...step },
    });
    return count;
  }

  /** Says that a message went by email instead, wherever it is by now: the email may have been quicker than this. */
  async wentByEmail(id: string, tx: Tx): Promise<void> {
    await tx.invitationRecipient.updateMany({ where: { id }, data: { channel: "email" } });
  }

  /**
   * Sets those going again that were handed over before `since` and never reached the queue: the server stopped
   * between the two. Answers how many there were.
   */
  recoverLost(since: Date): Promise<number> {
    return this.prisma.$executeRaw`
      UPDATE invitation_recipients r SET status = 'waiting', handed_at = NULL, updated_at = now()
      WHERE r.status = 'sending' AND r.handed_at < ${since} AND r.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM notifications n
          WHERE n.entity_type = 'invitation_recipient' AND n.entity_id = r.id AND n.created_at >= r.handed_at)`;
  }
}

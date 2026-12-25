import { Injectable } from "@nestjs/common";
import { indiaDay } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { AskedSoFar } from "./chase-days.js";

type Tx = Prisma.TransactionClient;

/** What a home was sent that asks for an answer: its invitations and its reminders, over all their batches. */
export interface HomeAsks extends AskedSoFar {
  /** When the last of them went out; null when none did. */
  readonly askedAt: Date | null;
  /** When the last of them failed; null when it did not. */
  readonly failedAt: Date | null;
}

interface AsksRow {
  readonly householdId: string;
  readonly invitedAt: Date | null;
  readonly askedAt: Date | null;
  readonly reminders: number;
  readonly remindedAt: Date | null;
  readonly failedAt: Date | null;
}

const dayOf = (at: Date | null): string | null => at && indiaDay(at);

export const NEVER_ASKED: HomeAsks = {
  invitedOn: null,
  askedAt: null,
  reminders: 0,
  remindedOn: null,
  failedAt: null,
};

/** How often each home of a wedding was asked, for the next reminder and for the list of calls (D-375). */
@Injectable()
export class GuestAsksRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** By the household's id; one that was never asked has no entry. A save the date and an update ask for nothing. */
  async ofWedding(projectId: string, tx: Tx = this.prisma): Promise<ReadonlyMap<string, HomeAsks>> {
    const rows = await tx.$queryRaw<AsksRow[]>`
      SELECT r.family_group_id AS "householdId", min(r.sent_at) AS "invitedAt", max(r.sent_at) AS "askedAt",
        (count(*) FILTER (WHERE i.invitation_type = 'reminder'))::int AS "reminders",
        max(COALESCE(r.sent_at, b.send_at)) FILTER (WHERE i.invitation_type = 'reminder') AS "remindedAt",
        (array_agg(CASE WHEN r.status = 'failed' THEN r.updated_at END ORDER BY r.id DESC)
          FILTER (WHERE r.status <> 'cancelled'))[1] AS "failedAt"
      FROM invitation_recipients r
      JOIN invitation_batches b ON b.id = r.batch_id
      JOIN invitations i ON i.id = b.invitation_id
      WHERE r.project_id = ${projectId}::uuid AND r.deleted_at IS NULL
        AND i.invitation_type IN ('invitation', 'reminder')
      GROUP BY r.family_group_id`;
    return new Map(
      rows.map(({ householdId, invitedAt, remindedAt, ...asks }) => [
        householdId,
        { ...asks, invitedOn: dayOf(invitedAt), remindedOn: dayOf(remindedAt) },
      ]),
    );
  }
}

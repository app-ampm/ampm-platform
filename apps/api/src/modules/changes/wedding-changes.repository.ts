import { Injectable } from "@nestjs/common";
import type { WeddingChangeFacts } from "@ampm/core";

import { OPEN_CHANGE, PROMISED_CHANGE } from "../../db/open-changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const CHANGE_SELECT = {
  id: true,
  projectId: true,
  kind: true,
  functionId: true,
  budgetLineId: true,
  clientRequestId: true,
  factsJson: true,
  changedByUserId: true,
  changedBy: { select: { id: true, name: true } },
  givenOutAt: true,
  createdAt: true,
} as const satisfies Prisma.WeddingChangeSelect;

export type ChangeRow = Prisma.WeddingChangeGetPayload<{ select: typeof CHANGE_SELECT }>;

/** One large change as whoever made it notes it. */
export interface NotedChange {
  readonly projectId: string;
  readonly facts: WeddingChangeFacts;
  /** Of the team, or one of the family who said yes to an amount. */
  readonly changedByUserId: string;
}

/** Written, and its tasks not given out yet. */
const TO_GIVE_OUT = {
  givenOutAt: null,
  withdrawnAt: null,
  deletedAt: null,
} as const satisfies Prisma.WeddingChangeWhereInput;

/** The records a change names, which its foreign keys tie to its own wedding. */
function subjectOf(facts: WeddingChangeFacts) {
  switch (facts.kind) {
    case "function_date":
    case "function_venue":
      return { functionId: facts.function.id };
    case "budget_line":
      return { budgetLineId: facts.line.id };
    case "client_request":
      return { budgetLineId: facts.line.id, clientRequestId: facts.request.id };
    default:
      return {};
  }
}

/** Queries on `wedding_changes`. The caller has shown that it reaches the wedding. */
@Injectable()
export class WeddingChangesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    { projectId, facts, changedByUserId }: NotedChange,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.weddingChange.create({
      data: {
        projectId,
        kind: facts.kind,
        ...subjectOf(facts),
        factsJson: facts,
        changedByUserId,
        createdBy: changedByUserId,
      },
    });
  }

  /** Whether the same thing changed before and was not put back. */
  async isKnown({ projectId, facts }: NotedChange, tx: Prisma.TransactionClient): Promise<boolean> {
    const subject = { projectId, kind: facts.kind, ...subjectOf(facts) };
    const where = { ...subject, withdrawnAt: null, deletedAt: null };
    return (await tx.weddingChange.count({ where })) > 0;
  }

  /** Those of a wedding whose tasks are still to be given out, the earliest first. */
  async toGiveOut(projectId: string): Promise<string[]> {
    const rows = await this.prisma.weddingChange.findMany({
      where: { ...TO_GIVE_OUT, projectId },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }

  /** The same over every wedding, of those written before a moment: what no job ever got to. */
  async leftOver(before: Date, take: number): Promise<string[]> {
    const rows = await this.prisma.weddingChange.findMany({
      where: { ...TO_GIVE_OUT, createdAt: { lt: before } },
      orderBy: { createdAt: "asc" },
      take,
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }

  /** Holds one whose tasks are still to be given out; null when somebody was first. */
  async claim(id: string, tx: Prisma.TransactionClient): Promise<ChangeRow | null> {
    await tx.$queryRaw`SELECT id FROM wedding_changes WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.weddingChange.findFirst({ where: { ...TO_GIVE_OUT, id }, select: CHANGE_SELECT });
  }

  /** Those of the same thing given out before it and not withdrawn since, the earliest first. */
  sameBefore(
    { id, projectId, kind, functionId, budgetLineId, clientRequestId }: ChangeRow,
    tx: Prisma.TransactionClient,
  ): Promise<ChangeRow[]> {
    const subject = { projectId, kind, functionId, budgetLineId, clientRequestId };
    return tx.weddingChange.findMany({
      where: {
        ...subject,
        id: { not: id },
        givenOutAt: { not: null },
        withdrawnAt: null,
        deletedAt: null,
      },
      orderBy: { id: "asc" },
      select: CHANGE_SELECT,
    });
  }

  /** Its tasks are given out; `facts` as they stand with the earlier ones it took in. */
  async givenOut(
    id: string,
    facts: WeddingChangeFacts,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const data = { givenOutAt: new Date(), factsJson: facts };
    await tx.weddingChange.update({ where: { id }, data });
  }

  async withdraw(ids: readonly string[], tx: Prisma.TransactionClient): Promise<void> {
    if (ids.length === 0) return;
    const data = { withdrawnAt: new Date() };
    await tx.weddingChange.updateMany({ where: { id: { in: [...ids] } }, data });
  }

  /** The family's own changes of a line that AMPM said yes to, before their yes to the amount itself. */
  promised(budgetLineId: string, tx: Prisma.TransactionClient): Promise<ChangeRow[]> {
    return tx.weddingChange.findMany({
      where: { ...PROMISED_CHANGE, budgetLineId },
      select: CHANGE_SELECT,
    });
  }

  async agreed(ids: readonly string[], tx: Prisma.TransactionClient): Promise<void> {
    if (ids.length === 0) return;
    const data = { agreedAt: new Date() };
    await tx.weddingChange.updateMany({ where: { id: { in: [...ids] } }, data });
  }

  /** The wedding's that somebody has still to look at, the latest first. */
  openOn(projectId: string): Promise<ChangeRow[]> {
    return this.prisma.weddingChange.findMany({
      where: { ...OPEN_CHANGE, projectId },
      orderBy: { id: "desc" },
      select: CHANGE_SELECT,
    });
  }

  /** The wedding a change is of, for a job that has only the change. */
  async weddingOf(id: string, tx: Prisma.TransactionClient): Promise<string | null> {
    const row = await tx.weddingChange.findUnique({ where: { id }, select: { projectId: true } });
    return row?.projectId ?? null;
  }
}

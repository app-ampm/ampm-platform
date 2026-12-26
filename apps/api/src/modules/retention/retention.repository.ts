import { Injectable } from "@nestjs/common";
import type { RetentionKind } from "@ampm/core";

import type { Agreed, DueToGo } from "../../common/kept-for-a-time.js";
import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const ROW = {
  id: true,
  kind: true,
  status: true,
  goesOn: true,
  itemCount: true,
  keptUntil: true,
  keptReason: true,
  projectId: true,
  leadId: true,
  project: { select: { name: true } },
  lead: { select: { name: true } },
  decidedBy: true,
  decidedAt: true,
  decider: { select: { name: true } },
} as const satisfies Prisma.RetentionProposalSelect;

export type ProposalRow = Prisma.RetentionProposalGetPayload<{ select: typeof ROW }>;

/** Those somebody can still answer: open, kept until a day to come, or agreed to and not all gone yet. */
const waiting = (today: string): Prisma.RetentionProposalWhereInput => ({
  OR: [
    { status: "open" },
    { status: "kept", keptUntil: { gt: storedDay(today) } },
    { status: "approved", finishedAt: null },
  ],
});

/** The wedding or the enquiry a proposal is about. */
export const subjectOf = ({ projectId, leadId }: Pick<ProposalRow, "projectId" | "leadId">) =>
  projectId ?? leadId ?? "";

/** The proposals to delete what was kept long enough, and what became of each: `retention_proposals`. */
@Injectable()
export class RetentionRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Those that can be answered, the soonest day first. */
  waiting(today: string, take: number): Promise<ProposalRow[]> {
    return this.prisma.retentionProposal.findMany({
      where: waiting(today),
      orderBy: [{ goesOn: "asc" }, { id: "asc" }],
      take,
      select: ROW,
    });
  }

  /** One that can still be answered, held until the caller has. */
  async hold(id: string, today: string, tx: Tx): Promise<ProposalRow | null> {
    await tx.$queryRaw`SELECT id FROM retention_proposals WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.retentionProposal.findFirst({
      where: { AND: [{ id }, waiting(today)] },
      select: ROW,
    });
  }

  /** Those agreed to of which something is left. */
  unfinished(): Promise<ProposalRow[]> {
    return this.prisma.retentionProposal.findMany({
      where: { status: "approved", finishedAt: null },
      orderBy: { decidedAt: "asc" },
      select: ROW,
    });
  }

  /**
   * Writes down what is due of a kind today. One that is due no more needs no answer, kept or not; one that was kept is
   * not asked about before its day. Answers which are new.
   */
  async propose(
    kind: RetentionKind,
    due: readonly DueToGo[],
    { today, now }: { readonly today: string; readonly now: Date },
  ): Promise<string[]> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.retentionProposal.findMany({
        where: { AND: [{ kind }, waiting(today)] },
        select: { id: true, status: true, projectId: true, leadId: true },
      });
      const before = new Map(rows.map((row) => [subjectOf(row), row]));
      const stillDue = new Set(due.map(({ subjectId }) => subjectId));
      const over = rows.filter((row) => !stillDue.has(subjectOf(row))).map(({ id }) => id);
      await this.lapse(over, tx);
      for (const { subjectId, goesOn, count } of due) {
        const row = before.get(subjectId);
        if (row?.status !== "open") continue;
        const data = { goesOn: storedDay(goesOn), itemCount: count };
        await tx.retentionProposal.updateMany({ where: { id: row.id, status: "open" }, data });
      }
      const added = await tx.retentionProposal.createManyAndReturn({
        data: due
          .filter(({ subjectId }) => !before.has(subjectId))
          .map(({ subjectId, goesOn, count }) => ({
            kind,
            ...(kind === "leads" ? { leadId: subjectId } : { projectId: subjectId }),
            goesOn: storedDay(goesOn),
            itemCount: count,
            // Whoever hears of it today hears that it is late, and is not told twice.
            remindedAt: goesOn < today ? now : null,
          })),
        skipDuplicates: true,
        select: { id: true },
      });
      return added.map(({ id }) => id);
    });
  }

  /** Those of one wedding or enquiry that wait for an answer. */
  async waitingOf(
    subjectId: string,
    today: string,
  ): Promise<{ readonly id: string; readonly kind: RetentionKind }[]> {
    const its = { OR: [{ projectId: subjectId }, { leadId: subjectId }] };
    return this.prisma.retentionProposal.findMany({
      where: { AND: [its, waiting(today)] },
      select: { id: true, kind: true },
    });
  }

  /** These need no answer any more: nothing of theirs is due. */
  async lapse(ids: readonly string[], tx: Tx = this.prisma): Promise<void> {
    await tx.retentionProposal.updateMany({
      where: { id: { in: [...ids] }, status: { in: ["open", "kept"] } },
      data: { status: "lapsed" },
    });
  }

  /** Claims the late ones nobody was reminded of since; answers one of them, or null when there is none. */
  async claimLate(today: string, since: Date, now: Date): Promise<string | null> {
    const claimed = await this.prisma.retentionProposal.updateManyAndReturn({
      where: {
        status: "open",
        goesOn: { lt: storedDay(today) },
        OR: [{ remindedAt: null }, { remindedAt: { lt: since } }],
      },
      data: { remindedAt: now },
      select: { id: true },
    });
    return claimed[0]?.id ?? null;
  }

  async approve(id: string, { by, at }: Agreed, tx: Tx): Promise<void> {
    await tx.retentionProposal.update({
      where: { id },
      data: {
        status: "approved",
        decidedBy: by,
        decidedAt: at,
        keptUntil: null,
        keptReason: null,
      },
    });
  }

  async keep(
    id: string,
    { until, reason }: { readonly until: string; readonly reason: string },
    { by, at }: Agreed,
    tx: Tx,
  ): Promise<void> {
    await tx.retentionProposal.update({
      where: { id },
      data: {
        status: "kept",
        decidedBy: by,
        decidedAt: at,
        keptUntil: storedDay(until),
        keptReason: reason,
      },
    });
  }

  /** All of it is gone. */
  async finish(id: string, erasedCount: number, at: Date): Promise<void> {
    await this.prisma.retentionProposal.updateMany({
      where: { id, status: "approved", finishedAt: null },
      data: { finishedAt: at, erasedCount },
    });
  }
}

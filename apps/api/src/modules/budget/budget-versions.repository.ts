import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const VERSION_SELECT = {
  id: true,
  title: true,
  amount: true,
  approvalId: true,
  line: {
    select: { id: true, projectId: true, status: true, approvedAmount: true, approvalId: true },
  },
} as const satisfies Prisma.BudgetLineVersionSelect;

export type BudgetVersionRow = Prisma.BudgetLineVersionGetPayload<{
  select: typeof VERSION_SELECT;
}>;

/** One time the family was asked about a line, in the words of that time. */
export interface AskedVersion {
  readonly description: string | null;
  readonly approvalId: string;
}

type NewVersion = Pick<
  Prisma.BudgetLineVersionUncheckedCreateInput,
  "budgetLineId" | "versionNumber" | "title" | "description" | "amount"
>;

/** Queries on `budget_line_versions`: what a family was asked about a line, each time it was (D-322). */
@Injectable()
export class BudgetVersionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** These versions, each with its line as it stands now. */
  named(ids: readonly string[]): Promise<BudgetVersionRow[]> {
    return this.prisma.budgetLineVersion.findMany({
      where: { id: { in: [...ids] }, line: { deletedAt: null } },
      select: VERSION_SELECT,
    });
  }

  find(id: string, tx: Prisma.TransactionClient = this.prisma): Promise<BudgetVersionRow | null> {
    return tx.budgetLineVersion.findFirst({
      where: { id, line: { deletedAt: null } },
      select: VERSION_SELECT,
    });
  }

  /** Each time the family was asked about one line, the newest first. */
  async asked(budgetLineId: string): Promise<AskedVersion[]> {
    const versions = await this.prisma.budgetLineVersion.findMany({
      where: { budgetLineId, approvalId: { not: null }, deletedAt: null },
      orderBy: { versionNumber: "desc" },
      select: { description: true, approvalId: true },
    });
    return versions.flatMap(({ description, approvalId }) =>
      approvalId === null ? [] : [{ description, approvalId }],
    );
  }

  create(
    version: NewVersion,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string }> {
    return tx.budgetLineVersion.create({
      data: { ...version, createdBy: actorId },
      select: { id: true },
    });
  }

  /** Ties a version to the approval that asks about it, in the change that writes them both. */
  async askedBy(id: string, approvalId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.budgetLineVersion.update({ where: { id }, data: { approvalId } });
  }
}

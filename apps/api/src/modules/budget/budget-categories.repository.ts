import { Injectable } from "@nestjs/common";
import type { BudgetCategoryUpdateRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const CATEGORY_SELECT = {
  id: true,
  categoryKey: true,
  name: true,
  sortOrder: true,
  isActive: true,
} as const satisfies Prisma.BudgetCategorySelect;

export type BudgetCategoryRow = Prisma.BudgetCategoryGetPayload<{ select: typeof CATEGORY_SELECT }>;

/** What budgets are sorted by (`budget_categories`), retired ones included. Never deleted: lines point at them. */
@Injectable()
export class BudgetCategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** In the order they were given; two with the same place go by name. */
  list(): Promise<BudgetCategoryRow[]> {
    return this.prisma.budgetCategory.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: CATEGORY_SELECT,
    });
  }

  /** Whether a line may be given this category. */
  async isInUse(id: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const where = { id, isActive: true, deletedAt: null };
    return (await tx.budgetCategory.count({ where })) > 0;
  }

  find(id: string, tx: Prisma.TransactionClient): Promise<BudgetCategoryRow | null> {
    return tx.budgetCategory.findFirst({
      where: { id, deletedAt: null },
      select: CATEGORY_SELECT,
    });
  }

  /** Whether a category already holds the key, live or not: the key is unique across every row. */
  async keyTaken(categoryKey: string, tx: Prisma.TransactionClient): Promise<boolean> {
    return (await tx.budgetCategory.count({ where: { categoryKey } })) > 0;
  }

  /** The place after the last category there is. */
  async nextPlace(tx: Prisma.TransactionClient): Promise<number> {
    const { _max } = await tx.budgetCategory.aggregate({ _max: { sortOrder: true } });
    return (_max.sortOrder ?? 0) + 1;
  }

  create(
    category: Pick<BudgetCategoryRow, "categoryKey" | "name" | "sortOrder">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<BudgetCategoryRow> {
    return tx.budgetCategory.create({
      data: { ...category, createdBy: actorId },
      select: CATEGORY_SELECT,
    });
  }

  update(
    id: string,
    change: BudgetCategoryUpdateRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<BudgetCategoryRow> {
    return tx.budgetCategory.update({
      where: { id },
      data: { ...change, updatedBy: actorId },
      select: CATEGORY_SELECT,
    });
  }
}

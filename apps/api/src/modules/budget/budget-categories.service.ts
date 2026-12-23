import { Injectable } from "@nestjs/common";
import {
  budgetCategoryKeyFor,
  errors,
  type BudgetCategoryCreateRequest,
  type BudgetCategoryList,
  type BudgetCategoryUpdateRequest,
  type BudgetCategoryView,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import {
  BudgetCategoriesRepository,
  type BudgetCategoryRow,
} from "./budget-categories.repository.js";

const toView = ({ categoryKey, ...row }: BudgetCategoryRow): BudgetCategoryView => ({
  ...row,
  key: categoryKey,
});

/**
 * What a wedding's budget is sorted by: Finance and the Super Admin add, rename, order and retire the
 * categories. A key never changes, so a rename shows on every line of the category, and a retired one stays
 * on the lines that have it.
 */
@Injectable()
export class BudgetCategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categories: BudgetCategoriesRepository,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<BudgetCategoryList> {
    return { items: (await this.categories.list()).map(toView) };
  }

  create({ name }: BudgetCategoryCreateRequest, actorId: string): Promise<BudgetCategoryView> {
    return this.prisma.$transaction(async (tx) => {
      const categoryKey = budgetCategoryKeyFor(name);
      if (await this.categories.keyTaken(categoryKey, tx)) {
        throw errors.conflict("There is a category with this name already");
      }
      const sortOrder = await this.categories.nextPlace(tx);
      const row = await this.categories.create({ categoryKey, name, sortOrder }, actorId, tx);
      await this.record({ action: "create", entityId: row.id, after: { categoryKey, name } }, tx);
      return toView(row);
    });
  }

  update(
    id: string,
    request: BudgetCategoryUpdateRequest,
    actorId: string,
  ): Promise<BudgetCategoryView> {
    return this.prisma.$transaction(async (tx) => {
      const stored = await this.categories.find(id, tx);
      if (!stored) throw errors.notFound();
      const changes = changesOf<BudgetCategoryUpdateRequest>(stored, request);
      if (!isChanged(changes)) return toView(stored);
      const row = await this.categories.update(id, changes.after, actorId, tx);
      await this.record({ action: "update", entityId: id, ...changes }, tx);
      return toView(row);
    });
  }

  private async record(
    event: Omit<AuditInput, "entityType">,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record({ entityType: "budget_category", ...event }, tx);
  }
}

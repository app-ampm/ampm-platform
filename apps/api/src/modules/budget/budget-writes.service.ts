import { Injectable } from "@nestjs/common";
import { errors, MAX_BUDGET_LINES } from "@ampm/core";
import type { BudgetReach } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { BudgetCategoriesRepository } from "./budget-categories.repository.js";
import { BudgetLinesRepository, type BudgetLineRow } from "./budget-lines.repository.js";

/** A wedding's budget held still by the transaction that changes it. */
export interface HeldBudget {
  readonly projectId: string;
  readonly tx: Prisma.TransactionClient;
}

/**
 * What every change of a budget goes through: the wedding is open and in reach, and held until the change is
 * saved, so two changes of a line follow one another. The family's answer does not hold it; a line that
 * answer moves is moved by a compare-and-swap of its own (`BudgetLinesRepository.settle`).
 */
@Injectable()
export class BudgetWrites {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly lines: BudgetLinesRepository,
    private readonly categories: BudgetCategoriesRepository,
    private readonly audit: AuditService,
  ) {}

  async on<T>(
    principal: Principal,
    access: Access,
    projectId: string,
    change: (held: HeldBudget) => Promise<T>,
  ): Promise<T> {
    await this.records.requireOpen(principal, access, projectId);
    return this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      return change({ projectId, tx });
    });
  }

  /** One line within the reach, as it stands; the 404 of one that is not there otherwise. */
  async line(held: HeldBudget, id: string, reach: BudgetReach): Promise<BudgetLineRow> {
    const row = await this.lines.find(held.projectId, id, reach, held.tx);
    if (!row) throw errors.notFound();
    return row;
  }

  /** All of these lines, or the same 404: nobody is told which of them is not there. */
  async these(
    held: HeldBudget,
    ids: readonly string[],
    reach: BudgetReach,
  ): Promise<BudgetLineRow[]> {
    const rows = await this.lines.among(held.projectId, ids, reach, held.tx);
    if (rows.length !== ids.length) throw errors.notFound();
    return rows;
  }

  /** Refuses one line more than a budget holds (409). */
  async assertRoom({ projectId, tx }: HeldBudget): Promise<void> {
    if ((await this.lines.count(projectId, tx)) < MAX_BUDGET_LINES) return;
    throw errors.conflict(`A budget holds ${MAX_BUDGET_LINES} lines at most`);
  }

  /** Refuses a category that is not there, or retired. */
  async assertCategory({ tx }: HeldBudget, id: string): Promise<void> {
    if (await this.categories.isInUse(id, tx)) return;
    throw errors.validation([{ path: "categoryId", message: "Choose a category" }]);
  }

  /** Every change of an amount, or of what the family sees, is audited (permission-matrix §9). */
  async record(
    { projectId, tx }: HeldBudget,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "budget_line", projectId, ...event }, tx);
  }
}

import { Injectable } from "@nestjs/common";
import { errors, type ErrorDetail } from "@ampm/core";
import { budgetReach, canPricePlates, reachesLine } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { BudgetImpact } from "../budget/budget-impact.service.js";
import { WeddingFunctionsRepository } from "../functions/wedding-functions.repository.js";
import { VendorOptionsRepository } from "../vendors/options/vendor-options.repository.js";
import type { MenuData } from "./menus.repository.js";

/** The wedding a menu is on, inside the transaction that writes it. */
interface OnWedding {
  readonly projectId: string;
  readonly tx: Prisma.TransactionClient;
}

/** The parts of a menu that name something else; one left out is not checked. */
export type MenuParts = Partial<
  Pick<MenuData, "functionId" | "catererAssignmentId" | "budgetLineId" | "platePrice">
>;

const OFF_THE_WEDDING: readonly string[] = ["cancelled", "declined"];

/**
 * The checks on what a menu names: a function of the wedding that goes ahead, a vendor still on it, and a line of its
 * budget the person may read. What a plate costs is for those who change the budget.
 */
@Injectable()
export class MenuChecks {
  constructor(
    private readonly functions: WeddingFunctionsRepository,
    private readonly vendors: VendorOptionsRepository,
    private readonly budget: BudgetImpact,
  ) {}

  /** Refuses the request (403) from somebody who has no part in the budget, or (400) naming every part that fails. */
  async assert(principal: Principal, on: OnWedding, parts: MenuParts): Promise<void> {
    const isAboutMoney = parts.platePrice !== undefined || parts.budgetLineId !== undefined;
    if (isAboutMoney && !canPricePlates(toPolicyPrincipal(principal), on.projectId)) {
      throw errors.forbidden("You cannot set what a plate costs");
    }
    const found = [
      await this.function(on, parts.functionId),
      await this.caterer(on, parts.catererAssignmentId),
      await this.line(principal, on, parts.budgetLineId),
    ];
    const faults = found.filter((fault): fault is ErrorDetail => fault !== null);
    if (faults.length > 0) throw errors.validation(faults);
  }

  private async function(
    { projectId, tx }: OnWedding,
    id: string | undefined,
  ): Promise<ErrorDetail | null> {
    if (id === undefined) return null;
    const row = await this.functions.find(projectId, id, tx);
    const fault = (message: string) => ({ path: "functionId", message });
    if (!row) return fault("Choose one of this wedding’s functions");
    return row.status === "cancelled" ? fault("This function is cancelled. Choose another") : null;
  }

  private async caterer(
    { projectId, tx }: OnWedding,
    id: string | null | undefined,
  ): Promise<ErrorDetail | null> {
    if (!id) return null;
    const row = await this.vendors.find(projectId, id, tx);
    if (row && !OFF_THE_WEDDING.includes(row.status)) return null;
    return { path: "catererId", message: "Choose one of this wedding’s vendors" };
  }

  private async line(
    principal: Principal,
    { projectId, tx }: OnWedding,
    id: string | null | undefined,
  ): Promise<ErrorDetail | null> {
    if (!id) return null;
    const line = await this.budget.line(projectId, id, tx);
    const reach = budgetReach(toPolicyPrincipal(principal), "read", projectId);
    if (line && reachesLine(reach, line.side)) return null;
    return { path: "budgetLineId", message: "Choose a line of this wedding’s budget" };
  }
}

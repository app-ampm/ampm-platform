import { Controller, Delete, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  budgetAskRequest,
  budgetCorrectionRequest,
  budgetSharingRequest,
  uuid,
  type BudgetAskRequest,
  type BudgetCorrectionRequest,
  type BudgetLineInternalView,
  type BudgetSharingRequest,
  type WeddingBudget,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { BudgetApprovals } from "./budget-approvals.service.js";
import { BudgetReads } from "./budget-reads.service.js";
import { BudgetSharing } from "./budget-sharing.service.js";

const projectParam = z.object({ projectId: uuid });
const lineParam = z.object({ projectId: uuid, lineId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type LineParam = z.infer<typeof lineParam>;

const LINES = "budget.budget_lines_client_facing";
const PROJECT = { projectParam: "projectId" } as const;
/** Putting a budget line to a family: Finance's one right to ask for approvals (permission-matrix §5.9). */
const ASK = ["creative.approvals.create", { ...PROJECT, subject: "budget_line" }] as const;

/**
 * What passes between AMPM and the family about the budget: which lines they see, which amounts they are
 * asked to approve, and Finance's correction of one they did (AC-36.2). Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/budget")
@UseGuards(WeddingsFeatureGuard)
export class BudgetFamilyController {
  constructor(
    private readonly sharing: BudgetSharing,
    private readonly approvals: BudgetApprovals,
    private readonly reads: BudgetReads,
  ) {}

  @Post("sharing")
  @HttpCode(200)
  @RequirePermission(`${LINES}.share`, PROJECT)
  @SelfAudited()
  async share(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(budgetSharingRequest) body: BudgetSharingRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBudget> {
    await this.sharing.change(principal, access, projectId, body);
    return this.reads.budget(principal, access, projectId);
  }

  /** The lines asked about are shared with the family as they are asked. */
  @Post("approvals")
  @HttpCode(200)
  @RequirePermission(...ASK)
  @SelfAudited()
  async ask(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(budgetAskRequest) body: BudgetAskRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBudget> {
    await this.approvals.ask(principal, access, projectId, body);
    return this.reads.budget(principal, access, projectId);
  }

  @Delete("lines/:lineId/approval")
  @RequirePermission(...ASK)
  @SelfAudited()
  takeBack(
    @ZodParams(lineParam) at: LineParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetLineInternalView> {
    return this.approvals.takeBack(principal, access, at);
  }

  /**
   * An amount the family approved, changed without asking them. Everyone who may edit the line gets here, so
   * that all but Finance hear that it is locked (409) and not that there is no such thing (AC-36.2).
   */
  @Post("lines/:lineId/correction")
  @HttpCode(200)
  @RequirePermission(`${LINES}.update`, { ...PROJECT, sided: true })
  @SelfAudited()
  correct(
    @ZodParams(lineParam) at: LineParam,
    @ZodBody(budgetCorrectionRequest) body: BudgetCorrectionRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetLineInternalView> {
    return this.approvals.correct(principal, access, at, body);
  }
}

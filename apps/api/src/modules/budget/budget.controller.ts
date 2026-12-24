import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  budgetFromProposalRequest,
  budgetLineCreateRequest,
  budgetLineUpdateRequest,
  uuid,
  type BudgetFromProposalRequest,
  type BudgetLineCreateRequest,
  type BudgetLineFinanceView,
  type BudgetLineHistory,
  type BudgetLineInternalView,
  type BudgetLineUpdateRequest,
  type BudgetProposalList,
  type WeddingBudget,
  type WeddingBudgetFinance,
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
import { BudgetHistory } from "./budget-history.service.js";
import { BudgetLinesService } from "./budget-lines.service.js";
import { BudgetProposals } from "./budget-proposals.service.js";
import { BudgetReads } from "./budget-reads.service.js";

const projectParam = z.object({ projectId: uuid });
const lineParam = z.object({ projectId: uuid, lineId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type LineParam = z.infer<typeof lineParam>;

const LINES = "budget.budget_lines_client_facing";
const COSTS = "budget.budget_lines_internal_cost";
const PROJECT = { projectParam: "projectId" } as const;
/** The hotel and vendor teams pass with their own lines, which `BudgetReads` and `BudgetLinesService` narrow to. */
const SIDED = { ...PROJECT, sided: true } as const;

/**
 * A wedding's budget for its team (TW-36, TW-37), behind the `weddings` switch (permission-matrix §5.7). What
 * the lines cost AMPM is read through routes of its own, under its own permission: the others have no field
 * for it (AC-36.1).
 */
@Controller("projects-admin/weddings/:projectId/budget")
@UseGuards(WeddingsFeatureGuard)
export class BudgetController {
  constructor(
    private readonly reads: BudgetReads,
    private readonly lines: BudgetLinesService,
    private readonly history: BudgetHistory,
    private readonly proposals: BudgetProposals,
  ) {}

  @Get()
  @RequirePermission(`${LINES}.read`, SIDED)
  budget(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBudget> {
    return this.reads.budget(principal, access, projectId);
  }

  @Get("costs")
  @RequirePermission(`${COSTS}.read`, SIDED)
  budgetWithCosts(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBudgetFinance> {
    return this.reads.budgetWithCosts(principal, access, projectId);
  }

  @Get("lines/:lineId")
  @RequirePermission(`${LINES}.read`, SIDED)
  line(
    @ZodParams(lineParam) at: LineParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetLineInternalView> {
    return this.reads.line(principal, access, at);
  }

  @Get("lines/:lineId/costs")
  @RequirePermission(`${COSTS}.read`, SIDED)
  lineWithCost(
    @ZodParams(lineParam) at: LineParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetLineFinanceView> {
    return this.reads.lineWithCost(principal, access, at);
  }

  @Get("lines/:lineId/history")
  @RequirePermission(`${LINES}.read`, SIDED)
  lineHistory(
    @ZodParams(lineParam) at: LineParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetLineHistory> {
    return this.history.of(principal, access, at);
  }

  /** The hotels' proposals the family accepted that have no line yet, for whoever may add one. */
  @Get("proposals")
  @RequirePermission(`${LINES}.create`, PROJECT)
  openProposals(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetProposalList> {
    return this.proposals.list(principal, access, projectId);
  }

  @Post("proposals")
  @HttpCode(201)
  @RequirePermission(`${LINES}.create`, PROJECT)
  @SelfAudited()
  addProposal(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(budgetFromProposalRequest) body: BudgetFromProposalRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetLineInternalView> {
    return this.proposals.add(principal, access, projectId, body);
  }

  @Post("lines")
  @HttpCode(201)
  @RequirePermission(`${LINES}.create`, PROJECT)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(budgetLineCreateRequest) body: BudgetLineCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetLineInternalView> {
    return this.lines.create(principal, access, projectId, body);
  }

  @Patch("lines/:lineId")
  @RequirePermission(`${LINES}.update`, SIDED)
  @SelfAudited()
  update(
    @ZodParams(lineParam) at: LineParam,
    @ZodBody(budgetLineUpdateRequest) body: BudgetLineUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetLineInternalView> {
    return this.lines.update(principal, access, at, body);
  }

  /** Answers with the budget as it is without the line. */
  @Delete("lines/:lineId")
  @RequirePermission(`${LINES}.delete`, PROJECT)
  @SelfAudited()
  async remove(
    @ZodParams(lineParam) at: LineParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingBudget> {
    await this.lines.remove(principal, access, at);
    return this.reads.budget(principal, access, at.projectId);
  }
}

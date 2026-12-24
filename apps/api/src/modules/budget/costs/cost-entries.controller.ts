import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  costEntryCreateRequest,
  costEntryUpdateRequest,
  uuid,
  type CostEntryCreateRequest,
  type CostEntryList,
  type CostEntryUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { CostEntries } from "./cost-entries.service.js";

const lineParam = z.object({ projectId: uuid, lineId: uuid });
const entryParam = lineParam.extend({ entryId: uuid });

type LineParam = z.infer<typeof lineParam>;
type EntryParam = z.infer<typeof entryParam>;

const KEY = "budget.cost_entries";
const PROJECT = { projectParam: "projectId" } as const;
/** The hotel team passes with its own lines, which `CostEntries` narrows to. */
const SIDED = { ...PROJECT, sided: true } as const;

/**
 * What AMPM spent on a line of a wedding's budget (TW-37, permission-matrix §5.7), RESTRICTED-FINANCE. Every
 * change answers with the line's costs as it left them. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/budget/lines/:lineId/cost-entries")
@UseGuards(WeddingsFeatureGuard)
export class CostEntriesController {
  constructor(private readonly costs: CostEntries) {}

  @Get()
  @RequirePermission(`${KEY}.read`, SIDED)
  list(
    @ZodParams(lineParam) at: LineParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<CostEntryList> {
    return this.costs.list(principal, access, at);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${KEY}.create`, SIDED)
  @SelfAudited()
  add(
    @ZodParams(lineParam) at: LineParam,
    @ZodBody(costEntryCreateRequest) body: CostEntryCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<CostEntryList> {
    return this.costs.add(principal, access, at, body);
  }

  @Patch(":entryId")
  @RequirePermission(`${KEY}.update`, PROJECT)
  @SelfAudited()
  correct(
    @ZodParams(entryParam) at: EntryParam,
    @ZodBody(costEntryUpdateRequest) body: CostEntryUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<CostEntryList> {
    return this.costs.correct(principal, access, at, body);
  }

  @Delete(":entryId")
  @RequirePermission(`${KEY}.delete`, PROJECT)
  @SelfAudited()
  remove(
    @ZodParams(entryParam) at: EntryParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<CostEntryList> {
    return this.costs.remove(principal, access, at);
  }
}

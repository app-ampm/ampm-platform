import { Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  functionBackRequest,
  uuid,
  weddingBackRequest,
  type FunctionBackRequest,
  type WeddingBackRequest,
  type WeddingProjectStaffView,
  type WeddingReadiness,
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
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import type { FunctionAt } from "../readiness/function-standing.service.js";
import { CHECKS } from "../readiness/readiness-keys.js";
import { FunctionDayMoves } from "./function-day-moves.service.js";
import { WeddingDayMoves } from "./wedding-day-moves.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const functionParam = z.object({ projectId: uuid, functionId: uuid });

const HERE = { projectParam: "projectId" } as const;
const MOVES_WEDDING = "projects.wedding_projects.update";
/** Whoever works on a function's checks reaches its moves; which of them may make one is §7's to say. */
const MOVES_FUNCTION = `${CHECKS}.update` as const;

/** The moves of the wedding day (phase 4 slice 5a, permission-matrix §7, D-419), behind the `wedding_day` switch. */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(WeddingDayGuard)
export class DayMovesController {
  constructor(
    private readonly weddings: WeddingDayMoves,
    private readonly functions: FunctionDayMoves,
  ) {}

  /** Every confirmed function is ready. */
  @Post("mark-ready")
  @HttpCode(200)
  @RequirePermission(MOVES_WEDDING, HERE)
  @SelfAudited()
  markReady(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.weddings.markReady(principal, access, projectId);
  }

  /** The wedding has begun. */
  @Post("go-live")
  @HttpCode(200)
  @RequirePermission(MOVES_WEDDING, HERE)
  @SelfAudited()
  goLive(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.weddings.goLive(principal, access, projectId);
  }

  /** Every function is over, and what is left is to close it (D-426). */
  @Post("start-closing")
  @HttpCode(200)
  @RequirePermission(MOVES_WEDDING, HERE)
  @SelfAudited()
  startClosing(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.weddings.startClosing(principal, access, projectId);
  }

  /** One step back, with why. */
  @Post("take-back")
  @HttpCode(200)
  @RequirePermission(MOVES_WEDDING, HERE)
  @SelfAudited()
  takeBack(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(weddingBackRequest) body: WeddingBackRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.weddings.takeBack(principal, access, projectId, body);
  }

  /** One function begins (AC-13.1). */
  @Post("functions/:functionId/go-live")
  @HttpCode(200)
  @RequirePermission(MOVES_FUNCTION, HERE)
  @SelfAudited()
  functionLive(
    @ZodParams(functionParam) at: FunctionAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.functions.goLive(principal, access, at);
  }

  /** It is over. */
  @Post("functions/:functionId/finish")
  @HttpCode(200)
  @RequirePermission(MOVES_FUNCTION, HERE)
  @SelfAudited()
  functionOver(
    @ZodParams(functionParam) at: FunctionAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.functions.finish(principal, access, at);
  }

  /** It was not going on after all, or is not over yet; with why. */
  @Post("functions/:functionId/take-back")
  @HttpCode(200)
  @RequirePermission(MOVES_FUNCTION, HERE)
  @SelfAudited()
  functionBack(
    @ZodParams(functionParam) at: FunctionAt,
    @ZodBody(functionBackRequest) body: FunctionBackRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.functions.takeBack(principal, access, at, body);
  }
}

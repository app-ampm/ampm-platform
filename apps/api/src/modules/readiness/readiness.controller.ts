import { Controller, Delete, Get, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  checkCreateRequest,
  checkMarkRequest,
  checkUpdateRequest,
  exceptionAnswerRequest,
  exceptionAskRequest,
  readinessStartRequest,
  uuid,
  type CheckCreateRequest,
  type CheckMarkRequest,
  type CheckUpdateRequest,
  type ExceptionAnswerRequest,
  type ExceptionAskRequest,
  type ReadinessStartRequest,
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
import { CheckExceptions } from "./check-exceptions.service.js";
import { CheckMarks } from "./check-marks.service.js";
import type { CheckAt } from "./check-record.service.js";
import { Checks } from "./checks.service.js";
import type { FunctionAt } from "./function-standing.service.js";
import { CHECKS, EXCEPTIONS } from "./readiness-keys.js";
import { Readiness } from "./readiness.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const functionParam = z.object({ projectId: uuid, functionId: uuid });
const checkParam = z.object({ projectId: uuid, checkId: uuid });

const HERE = { projectParam: "projectId" } as const;

/**
 * How ready a wedding's functions are (TW-74, permission-matrix §5.6, D-401), behind the `wedding_day` switch. What a
 * check says is for whoever adds checks; where one stands is marked by everyone who works on them, who may also ask to go
 * live without it, which a Super Admin alone allows (D-402).
 */
@Controller("projects-admin/weddings/:projectId/readiness")
@UseGuards(WeddingDayGuard)
export class ReadinessController {
  constructor(
    private readonly readiness: Readiness,
    private readonly checks: Checks,
    private readonly marks: CheckMarks,
    private readonly exceptions: CheckExceptions,
  ) {}

  @Get()
  @RequirePermission(`${CHECKS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.readiness.list(principal, access, projectId);
  }

  @Post()
  @RequirePermission(`${CHECKS}.create`, HERE)
  @SelfAudited()
  start(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(readinessStartRequest) body: ReadinessStartRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.readiness.start(principal, access, projectId, body);
  }

  @Post("functions/:functionId/checks")
  @RequirePermission(`${CHECKS}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(functionParam) at: FunctionAt,
    @ZodBody(checkCreateRequest) body: CheckCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.checks.add(principal, access, at, body);
  }

  @Patch("checks/:checkId")
  @RequirePermission(`${CHECKS}.create`, HERE)
  @SelfAudited()
  change(
    @ZodParams(checkParam) at: CheckAt,
    @ZodBody(checkUpdateRequest) body: CheckUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.checks.change(principal, access, at, body);
  }

  @Delete("checks/:checkId")
  @RequirePermission(`${CHECKS}.create`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(checkParam) at: CheckAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.checks.remove(principal, access, at);
  }

  @Put("checks/:checkId/status")
  @RequirePermission(`${CHECKS}.update`, HERE)
  @SelfAudited()
  mark(
    @ZodParams(checkParam) at: CheckAt,
    @ZodBody(checkMarkRequest) body: CheckMarkRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.marks.mark(principal, access, at, body);
  }

  @Post("checks/:checkId/exception")
  @RequirePermission(`${CHECKS}.update`, HERE)
  @SelfAudited()
  ask(
    @ZodParams(checkParam) at: CheckAt,
    @ZodBody(exceptionAskRequest) body: ExceptionAskRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.exceptions.ask(principal, access, at, body);
  }

  @Delete("checks/:checkId/exception")
  @RequirePermission(`${CHECKS}.update`, HERE)
  @SelfAudited()
  takeBack(
    @ZodParams(checkParam) at: CheckAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.exceptions.takeBack(principal, access, at);
  }

  @Put("checks/:checkId/exception/answer")
  @RequirePermission(`${EXCEPTIONS}.approve`, HERE)
  @SelfAudited()
  answer(
    @ZodParams(checkParam) at: CheckAt,
    @ZodBody(exceptionAnswerRequest) body: ExceptionAnswerRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingReadiness> {
    return this.exceptions.answer(principal, access, at, body);
  }
}

import { Controller, Delete, Get, HttpCode, Post, Put, UseGuards } from "@nestjs/common";
import {
  closingAnswerRequest,
  closingAskRequest,
  closingItemParam,
  closingTickRequest,
  uuid,
  weddingReopenRequest,
  type ClosingAnswerRequest,
  type ClosingAskRequest,
  type ClosingItemParam,
  type ClosingList,
  type ClosingTickRequest,
  type WeddingProjectStaffView,
  type WeddingReopenRequest,
} from "@ampm/core";
import { CLOSING_ITEMS, CLOSING_SUBJECTS } from "@ampm/policy";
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
import { ClosingExceptions } from "./closing-exceptions.service.js";
import { CLOSE } from "./closing-keys.js";
import { ClosingLists } from "./closing-list.service.js";
import { ClosingTicks } from "./closing-ticks.service.js";
import { WeddingClosing } from "./wedding-closing.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;

const HERE = { projectParam: "projectId" } as const;
/** Every role has its own items: which of them a caller reads or ticks is asked for each (`mayOnClosing`). */
const ITEMS = { ...HERE, subjects: CLOSING_SUBJECTS } as const;
const UPDATE = `${CLOSING_ITEMS}.update` as const;

/** Closing a wedding (TW-45, D-427), behind the `wedding_day` switch. */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(WeddingDayGuard)
export class ClosingController {
  constructor(
    private readonly lists: ClosingLists,
    private readonly ticks: ClosingTicks,
    private readonly exceptions: ClosingExceptions,
    private readonly closing: WeddingClosing,
  ) {}

  @Get("closing-list")
  @RequirePermission(`${CLOSING_ITEMS}.read`, ITEMS)
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClosingList> {
    return this.lists.read(principal, access, projectId);
  }

  /** Ticks an item its records agree with, or takes the tick back. */
  @Put("closing-list/:key")
  @RequirePermission(UPDATE, ITEMS)
  @SelfAudited()
  tick(
    @ZodParams(closingItemParam) at: ClosingItemParam,
    @ZodBody(closingTickRequest) body: ClosingTickRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClosingList> {
    return this.ticks.tick(principal, access, at, body);
  }

  /** Asks to close the wedding without it. */
  @Post("closing-list/:key/exception")
  @HttpCode(200)
  @RequirePermission(UPDATE, ITEMS)
  @SelfAudited()
  ask(
    @ZodParams(closingItemParam) at: ClosingItemParam,
    @ZodBody(closingAskRequest) body: ClosingAskRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClosingList> {
    return this.exceptions.ask(principal, access, at, body);
  }

  /** A Super Admin allows or refuses it (§7). */
  @Post("closing-list/:key/exception/answer")
  @HttpCode(200)
  @RequirePermission(UPDATE, ITEMS)
  @SelfAudited()
  answer(
    @ZodParams(closingItemParam) at: ClosingItemParam,
    @ZodBody(closingAnswerRequest) body: ClosingAnswerRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClosingList> {
    return this.exceptions.answer(principal, access, at, body);
  }

  @Delete("closing-list/:key/exception")
  @RequirePermission(UPDATE, ITEMS)
  @SelfAudited()
  takeBack(
    @ZodParams(closingItemParam) at: ClosingItemParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClosingList> {
    return this.exceptions.takeBack(principal, access, at);
  }

  /** Closes it, once every item is settled. The list is looked at again here, so the guard passes whoever may. */
  @Post("close")
  @HttpCode(200)
  @RequirePermission(CLOSE, { ...HERE, checks: ["closure_ready"] })
  @SelfAudited()
  close(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.closing.close(principal, access, projectId);
  }

  /** Opens a closed one again: a Super Admin's alone (§7). */
  @Post("reopen")
  @HttpCode(200)
  @RequirePermission("projects.wedding_projects.update", HERE)
  @SelfAudited()
  reopen(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(weddingReopenRequest) body: WeddingReopenRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProjectStaffView> {
    return this.closing.reopen(principal, access, projectId, body);
  }
}

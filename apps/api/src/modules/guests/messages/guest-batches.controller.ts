import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  guestBatchesQuery,
  guestBatchRequest,
  guestBatchTryRequest,
  uuid,
  type GuestBatch,
  type GuestBatchCheck,
  type GuestBatchesQuery,
  type GuestBatchPage,
  type GuestBatchRequest,
  type GuestBatchRetried,
  type GuestBatchTryRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { MESSAGES } from "../guest-reach.js";
import { GuestBatches } from "./guest-batches.service.js";
import { GuestMessageTries } from "./guest-message-tries.service.js";

const projectParam = z.object({ projectId: uuid });
const batchParam = projectParam.extend({ batchId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
type BatchParam = z.infer<typeof batchParam>;

const PROJECT = { projectParam: "projectId" } as const;

/** Sending an invitation to a wedding's guests (TW-41, permission-matrix §5.10, D-372), behind the `guests` switch. */
@Controller("projects-admin/weddings/:projectId/guest-batches")
@UseGuards(GuestsFeatureGuard)
export class GuestBatchesController {
  constructor(
    private readonly batches: GuestBatches,
    private readonly tries: GuestMessageTries,
  ) {}

  @Get()
  @RequirePermission(`${MESSAGES}.read`, PROJECT)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodQuery(guestBatchesQuery) query: GuestBatchesQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestBatchPage> {
    return this.batches.list(principal, access, projectId, query);
  }

  @Post()
  @RequirePermission(`${MESSAGES}.create`, PROJECT)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(guestBatchRequest) body: GuestBatchRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestBatch> {
    return this.batches.create(principal, access, projectId, body);
  }

  /** Writes nothing: it is asked with the request that would be sent. */
  @Post("check")
  @HttpCode(200)
  @RequirePermission(`${MESSAGES}.create`, PROJECT)
  @SelfAudited()
  check(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(guestBatchRequest) body: GuestBatchRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestBatchCheck> {
    return this.batches.check(principal, access, projectId, body);
  }

  @Post("try")
  @HttpCode(204)
  @RequirePermission(`${MESSAGES}.create`, PROJECT)
  @SelfAudited()
  tryOut(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(guestBatchTryRequest) body: GuestBatchTryRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<void> {
    return this.tries.send(principal, access, projectId, body);
  }

  @Get(":batchId")
  @RequirePermission(`${MESSAGES}.read`, PROJECT)
  one(
    @ZodParams(batchParam) ref: BatchParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestBatch> {
    return this.batches.one(principal, access, ref);
  }

  @Post(":batchId/cancel")
  @HttpCode(200)
  @RequirePermission(`${MESSAGES}.update`, PROJECT)
  @SelfAudited()
  cancel(
    @ZodParams(batchParam) ref: BatchParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestBatch> {
    return this.batches.cancel(principal, access, ref);
  }

  /** Writes to guests, so it needs the right to send. */
  @Post(":batchId/retry")
  @HttpCode(200)
  @RequirePermission(`${MESSAGES}.create`, PROJECT)
  @SelfAudited()
  retry(
    @ZodParams(batchParam) ref: BatchParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestBatchRetried> {
    return this.batches.retry(principal, access, ref);
  }
}

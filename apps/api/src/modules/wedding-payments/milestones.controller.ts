import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  milestoneCreateRequest,
  milestoneUpdateRequest,
  paymentEntryRequest,
  paymentReason,
  uuid,
  type MilestoneCreateRequest,
  type MilestoneUpdateRequest,
  type PaymentEntryRequest,
  type PaymentReason,
  type WeddingPayments,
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
import { FamilyReminder } from "./family-reminder.service.js";
import { MilestonePayments } from "./milestone-payments.service.js";
import { MilestonesService } from "./milestones.service.js";
import { PaymentReads } from "./payment-reads.service.js";

const projectParam = z.object({ projectId: uuid });
const milestoneParam = z.object({ projectId: uuid, milestoneId: uuid });
const paymentParam = z.object({ projectId: uuid, paymentId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type MilestoneParam = z.infer<typeof milestoneParam>;
type PaymentParam = z.infer<typeof paymentParam>;

const MILESTONES = "crm.payment_milestones";
const HERE = { projectParam: "projectId" } as const;

/**
 * What a wedding's client pays AMPM, milestone by milestone (TW-81, TW-82, D-325, permission-matrix §5.2): Finance
 * and the Super Admin keep it, Sales and the wedding's Project Manager read it. Every change answers with all of
 * it, as the change leaves it. Behind the `weddings` switch.
 */
@Controller("projects-admin/weddings/:projectId/payments")
@UseGuards(WeddingsFeatureGuard)
export class MilestonesController {
  constructor(
    private readonly reads: PaymentReads,
    private readonly milestones: MilestonesService,
    private readonly payments: MilestonePayments,
    private readonly reminder: FamilyReminder,
  ) {}

  @Get()
  @RequirePermission(`${MILESTONES}.read`, HERE)
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.reads.read(principal, access, projectId);
  }

  @Post("milestones")
  @HttpCode(201)
  @RequirePermission(`${MILESTONES}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(milestoneCreateRequest) body: MilestoneCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.milestones.create(principal, access, projectId, body);
  }

  @Patch("milestones/:milestoneId")
  @RequirePermission(`${MILESTONES}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(milestoneParam) at: MilestoneParam,
    @ZodBody(milestoneUpdateRequest) body: MilestoneUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.milestones.update(principal, access, at, body);
  }

  @Delete("milestones/:milestoneId")
  @RequirePermission(`${MILESTONES}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(milestoneParam) at: MilestoneParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.milestones.remove(principal, access, at);
  }

  @Post("milestones/:milestoneId/waive")
  @HttpCode(200)
  @RequirePermission(`${MILESTONES}.update`, HERE)
  @SelfAudited()
  waive(
    @ZodParams(milestoneParam) at: MilestoneParam,
    @ZodBody(paymentReason) { reason }: PaymentReason,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.milestones.waive(principal, access, at, reason);
  }

  @Post("milestones/:milestoneId/restore")
  @HttpCode(200)
  @RequirePermission(`${MILESTONES}.update`, HERE)
  @SelfAudited()
  restore(
    @ZodParams(milestoneParam) at: MilestoneParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.milestones.restore(principal, access, at);
  }

  @Post("milestones/:milestoneId/remind")
  @HttpCode(200)
  @RequirePermission(`${MILESTONES}.update`, HERE)
  @SelfAudited()
  remind(
    @ZodParams(milestoneParam) at: MilestoneParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.reminder.remind(principal, access, at);
  }

  /** Money the client paid on a milestone. */
  @Post("milestones/:milestoneId/received")
  @HttpCode(201)
  @RequirePermission("crm.payments_inbound.create", HERE)
  @SelfAudited()
  receive(
    @ZodParams(milestoneParam) at: MilestoneParam,
    @ZodBody(paymentEntryRequest) body: PaymentEntryRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.payments.add(principal, access, at, body);
  }

  /** Money AMPM gave back of one payment (AC-36.6). */
  @Post("received/:paymentId/refunds")
  @HttpCode(201)
  @RequirePermission("crm.payments_outbound.create", HERE)
  @SelfAudited()
  giveBack(
    @ZodParams(paymentParam) at: PaymentParam,
    @ZodBody(paymentEntryRequest) body: PaymentEntryRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.payments.giveBack(principal, access, at, body);
  }

  /** Takes off a payment, or a refund, that was written down by mistake. */
  @Delete("received/:paymentId")
  @RequirePermission("crm.payments_inbound.delete", HERE)
  @SelfAudited()
  takeOff(
    @ZodParams(paymentParam) at: PaymentParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPayments> {
    return this.payments.takeOff(principal, access, at);
  }
}

import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  manualPaymentRequest,
  subscriptionCreateRequest,
  subscriptionExtendRequest,
  subscriptionReasonRequest,
  subscriptionListQuery,
  uuid,
  type ManualPaymentRequest,
  type SubscriptionCreateRequest,
  type SubscriptionCreateResponse,
  type SubscriptionExtendRequest,
  type SubscriptionHistory,
  type SubscriptionListQuery,
  type SubscriptionPage,
  type SubscriptionReasonRequest,
  type SubscriptionView,
} from "@ampm/core";
import {
  CHANGE_SUBSCRIPTION_STATUS,
  READ_SUBSCRIPTION_STATUS,
  RECORD_SUBSCRIPTION_PAYMENT,
} from "@ampm/policy";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  Audited,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { SubscriptionExtensionService } from "./subscription-extension.service.js";
import { SubscriptionStatusService } from "./subscription-status.service.js";
import { SubscriptionsService } from "./subscriptions.service.js";

const SUBSCRIPTION_PARAMS = z.object({ subscriptionId: uuid });

/**
 * Subscriptions (Module B CRM, feature 8.3). The purchase and the Finance manual bank transfer are
 * staff-initiated (the client self-purchase screen CP-11 defers): create starts a `pending_payment`
 * subscription and a gateway order; record-payment runs the activation step Finance uses for an
 * off-gateway payment (TW-14). Reads are the Sales/Finance workspace surface. The gateway webhook has
 * its own public, signature-verified controller. TW-14 (D-216) adds the history, read by whoever reads
 * subscriptions, and the extension: the update guard admits SA and SM, and the service keeps it SA's.
 */
@Controller("crm")
export class SubscriptionsController {
  constructor(
    private readonly subscriptions: SubscriptionsService,
    private readonly status: SubscriptionStatusService,
    private readonly extension: SubscriptionExtensionService,
  ) {}

  @Post("subscriptions")
  @RequirePermission("crm.subscriptions.create")
  @Audited({ entityType: "subscription", entityIdPath: "subscriptionId" })
  @HttpCode(201)
  create(
    @ZodBody(subscriptionCreateRequest) body: SubscriptionCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SubscriptionCreateResponse> {
    return this.subscriptions.create(body, staffId(principal));
  }

  @Post("subscriptions/:subscriptionId/record-payment")
  // Recording changes the subscription's status alone, which Finance may update too (D-125).
  @RequirePermission(RECORD_SUBSCRIPTION_PAYMENT.key, {
    fields: RECORD_SUBSCRIPTION_PAYMENT.fields,
  })
  @SelfAudited()
  @HttpCode(200)
  recordPayment(
    @ZodParams(z.object({ subscriptionId: uuid })) params: { subscriptionId: string },
    @ZodBody(manualPaymentRequest) body: ManualPaymentRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SubscriptionView> {
    return this.subscriptions.recordManualPayment(params.subscriptionId, body, principal);
  }

  /** SA or FA, with a reason (§7, D-214). The service audits the move with the reason. */
  @Post("subscriptions/:subscriptionId/suspend")
  @RequirePermission(CHANGE_SUBSCRIPTION_STATUS.key, { fields: CHANGE_SUBSCRIPTION_STATUS.fields })
  @SelfAudited()
  @HttpCode(200)
  suspend(
    @ZodParams(SUBSCRIPTION_PARAMS) params: { subscriptionId: string },
    @ZodBody(subscriptionReasonRequest) body: SubscriptionReasonRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SubscriptionView> {
    return this.status.suspend(params.subscriptionId, body.reason, principal);
  }

  /** SA or FA (§7, D-214): a suspended subscription back to active, on the term it had. */
  @Post("subscriptions/:subscriptionId/resume")
  @RequirePermission(CHANGE_SUBSCRIPTION_STATUS.key, { fields: CHANGE_SUBSCRIPTION_STATUS.fields })
  @SelfAudited()
  @HttpCode(200)
  resume(
    @ZodParams(SUBSCRIPTION_PARAMS) params: { subscriptionId: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<SubscriptionView> {
    return this.status.resume(params.subscriptionId, principal);
  }

  /** SA or SM, with a reason (§7, D-214). Nothing is deleted. */
  @Post("subscriptions/:subscriptionId/cancel")
  @RequirePermission(CHANGE_SUBSCRIPTION_STATUS.key, { fields: CHANGE_SUBSCRIPTION_STATUS.fields })
  @SelfAudited()
  @HttpCode(200)
  cancel(
    @ZodParams(SUBSCRIPTION_PARAMS) params: { subscriptionId: string },
    @ZodBody(subscriptionReasonRequest) body: SubscriptionReasonRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SubscriptionView> {
    return this.status.cancel(params.subscriptionId, body.reason, principal);
  }

  @Get("subscriptions")
  @RequirePermission(READ_SUBSCRIPTION_STATUS.key, { fields: READ_SUBSCRIPTION_STATUS.fields })
  list(@ZodQuery(subscriptionListQuery) query: SubscriptionListQuery): Promise<SubscriptionPage> {
    return this.subscriptions.list(query);
  }

  @Get("subscriptions/:subscriptionId")
  @RequirePermission(READ_SUBSCRIPTION_STATUS.key, { fields: READ_SUBSCRIPTION_STATUS.fields })
  get(
    @ZodParams(z.object({ subscriptionId: uuid })) params: { subscriptionId: string },
  ): Promise<SubscriptionView> {
    return this.subscriptions.get(params.subscriptionId);
  }

  @Get("subscriptions/:subscriptionId/history")
  @RequirePermission(READ_SUBSCRIPTION_STATUS.key, { fields: READ_SUBSCRIPTION_STATUS.fields })
  history(
    @ZodParams(SUBSCRIPTION_PARAMS) params: { subscriptionId: string },
  ): Promise<SubscriptionHistory> {
    return this.extension.historyOf(params.subscriptionId);
  }

  @Post("subscriptions/:subscriptionId/extend")
  @RequirePermission("crm.subscriptions.update")
  @SelfAudited()
  @HttpCode(200)
  extend(
    @ZodParams(SUBSCRIPTION_PARAMS) params: { subscriptionId: string },
    @ZodBody(subscriptionExtendRequest) body: SubscriptionExtendRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SubscriptionView> {
    return this.extension.extend(params.subscriptionId, body, principal);
  }
}

import { Module } from "@nestjs/common";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { PolicyModule } from "../../../policy/policy.module.js";
import { ConfigModule } from "../../admin/config/config.module.js";
import { NotificationModule } from "../../admin/notification/notification.module.js";
import { PaymentWebhookController } from "./payment-webhook.controller.js";
import { PaymentWebhookService } from "./payment-webhook.service.js";
import { PaymentAttemptsService } from "./payment-attempts.service.js";
import { PaymentsController } from "./payments.controller.js";
import { PaymentsService } from "./payments.service.js";
import {
  PAYMENT_ADAPTER,
  RazorpayPaymentAdapter,
  StubPaymentAdapter,
  type PaymentAdapter,
} from "./payment.adapter.js";
import { PaymentsRepository } from "./payments.repository.js";
import { PlansController } from "./plans.controller.js";
import { PlansRepository } from "./plans.repository.js";
import { PlansService } from "./plans.service.js";
import { PlanAdminController } from "./plan-admin.controller.js";
import { PlanAdminRepository } from "./plan-admin.repository.js";
import { PlanAdminService } from "./plan-admin.service.js";
import { PortalController } from "./portal.controller.js";
import { PortalPlanController } from "./portal-plan.controller.js";
import { PortalPlanService } from "./portal-plan.service.js";
import { PortalService } from "./portal.service.js";
import { SubscriptionActivationService } from "./subscription-activation.service.js";
import { SubscriptionExpiryService } from "./subscription-expiry.service.js";
import { SubscriptionNotices } from "./subscription-notices.js";
import { SubscriptionStatusService } from "./subscription-status.service.js";
import { SubscriptionExtensionService } from "./subscription-extension.service.js";
import { SubscriptionHistoryRepository } from "./subscription-history.repository.js";
import { SubscriptionTermsRepository } from "./subscription-terms.repository.js";
import { SubscriptionUnpaidService } from "./subscription-unpaid.service.js";
import { SubscriptionReportController } from "./subscription-report.controller.js";
import { SubscriptionReportRepository } from "./subscription-report.repository.js";
import { SubscriptionReportService } from "./subscription-report.service.js";
import { SubscriptionsController } from "./subscriptions.controller.js";
import { SubscriptionsRepository } from "./subscriptions.repository.js";
import { SubscriptionsService } from "./subscriptions.service.js";
import { WebhookEventsRepository } from "../../../common/webhooks/webhook-events.repository.js";
import { SubscriptionCounts } from "./subscription-counts.js";
import { ReconciliationRunService } from "../reconciliation/reconciliation-run.service.js";
import { ReconciliationController } from "../reconciliation/reconciliation.controller.js";
import { ReconciliationRepository } from "../reconciliation/reconciliation.repository.js";
import { ReconciliationService } from "../reconciliation/reconciliation.service.js";

/**
 * Module B — CRM subscriptions (feature 8.3): the public plan catalogue, the purchase that opens a
 * Razorpay order, the signed webhook and the Finance manual bank transfer that both run the one
 * activation step, and the expiry sweep. PolicyModule provides PrincipalService (to recompute
 * entitlements by invalidating the cache), ConfigModule the expiry notice window, NotificationModule
 * the client notices. The payment gateway is chosen by configuration: the in-process stub in
 * development/staging, Razorpay in production (env.ts refuses the stub there).
 */
@Module({
  imports: [NotificationModule, PolicyModule, ConfigModule],
  controllers: [
    PlansController,
    SubscriptionsController,
    PaymentWebhookController,
    PaymentsController,
    PortalController,
    PlanAdminController,
    PortalPlanController,
    SubscriptionReportController,
    ReconciliationController,
  ],
  providers: [
    PlansService,
    PlansRepository,
    SubscriptionsService,
    SubscriptionsRepository,
    PortalService,
    SubscriptionActivationService,
    SubscriptionExpiryService,
    SubscriptionNotices,
    SubscriptionStatusService,
    SubscriptionUnpaidService,
    SubscriptionExtensionService,
    SubscriptionHistoryRepository,
    SubscriptionTermsRepository,
    PlanAdminService,
    PlanAdminRepository,
    PortalPlanService,
    PaymentsRepository,
    PaymentAttemptsService,
    PaymentsService,
    SubscriptionReportRepository,
    SubscriptionReportService,
    SubscriptionCounts,
    WebhookEventsRepository,
    PaymentWebhookService,
    // TW-80 reconciliation against the gateway's settlements (D-239); it reads the adapter below.
    ReconciliationRepository,
    ReconciliationRunService,
    ReconciliationService,
    {
      provide: PAYMENT_ADAPTER,
      inject: [ENV, AppLogger],
      useFactory: (env: Env, logger: AppLogger): PaymentAdapter =>
        env.PAYMENT_PROVIDER === "razorpay" &&
        env.RAZORPAY_KEY_ID &&
        env.RAZORPAY_KEY_SECRET &&
        env.RAZORPAY_WEBHOOK_SECRET
          ? new RazorpayPaymentAdapter(
              env.RAZORPAY_KEY_ID,
              env.RAZORPAY_KEY_SECRET,
              env.RAZORPAY_WEBHOOK_SECRET,
              logger,
            )
          : new StubPaymentAdapter(),
    },
  ],
  // The staff dashboard counts subscriptions about to expire (D-233).
  exports: [SubscriptionCounts],
})
export class SubscriptionsModule {}

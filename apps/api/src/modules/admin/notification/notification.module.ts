import type { ExternalChannel } from "@ampm/core";
import { Module } from "@nestjs/common";
import nodemailer from "nodemailer";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import {
  ConsoleNotificationAdapter,
  NOTIFICATION_ADAPTERS,
  type NotificationAdapter,
  type NotificationAdapters,
} from "./notification.adapter.js";
import { WebhookEventsRepository } from "../../../common/webhooks/webhook-events.repository.js";
import { EmailDeliveryWebhookController } from "./email-delivery-webhook.controller.js";
import { EmailDeliveryRepository } from "./email-delivery.repository.js";
import { EmailDeliveryService } from "./email-delivery.service.js";
import { NotificationPreferencesController } from "./notification-preferences.controller.js";
import { NotificationPreferencesRepository } from "./notification-preferences.repository.js";
import { NotificationPreferencesService } from "./notification-preferences.service.js";
import { NoticeSender } from "./notice-sender.js";
import { NotificationFollowers } from "./notification-followers.js";
import { NotificationController } from "./notification.controller.js";
import { NotificationRepository, PrismaNotificationRepository } from "./notification.repository.js";
import { NotificationSender } from "./notification-sender.service.js";
import { NotificationService } from "./notification.service.js";
import { OwnNotificationsController } from "./own-notifications.controller.js";
import { OwnNotificationsRepository } from "./own-notifications.repository.js";
import { OwnNotificationsService } from "./own-notifications.service.js";
import { GatewaySmsAdapter } from "./gateway-sms.adapter.js";
import { PUSH_TRANSPORT, pushTransportFor } from "./expo-push.transport.js";
import { PushDeviceController } from "./push-device.controller.js";
import { PushDeviceService } from "./push-device.service.js";
import { PushDevicesRepository } from "./push-devices.repository.js";
import { PushReceiptsService } from "./push-receipts.service.js";
import {
  PushNotificationAdapter,
  type PushDeviceStore,
  type PushTransport,
} from "./push.adapter.js";
import { SentMessagesRecord } from "./sent-messages.record.js";
import { SentMessages } from "./sent-messages.service.js";
import { smsTransportFor } from "./sms-transports.js";
import { SmtpEmailAdapter, type MailTransport } from "./smtp-email.adapter.js";
import { StaffAlertRecipients } from "./staff-alert-recipients.js";

/** Builds the SMTP transport from env; isolates the nodemailer import to this composition root. */
function smtpTransport(env: Env): MailTransport {
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    // Require TLS when not using implicit TLS, so a stripped STARTTLS aborts rather than sending the
    // credentials and message in cleartext (security.md). Auth is set only when both parts are present
    // (env refuses a user without a password), never with an empty password.
    requireTLS: !env.SMTP_SECURE,
    ...(env.SMTP_USER && env.SMTP_PASSWORD
      ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }
      : {}),
  });
  return {
    async sendMail(message) {
      const info = await transporter.sendMail(message);
      return { messageId: info.messageId };
    },
  };
}

/** The push provider and the phones it sends to; no transport while none is configured (D-245). */
export interface PushSetup {
  readonly transport: PushTransport | null;
  readonly devices: PushDeviceStore;
}

/**
 * Email goes to the real SMTP adapter when configured, SMS to the configured DLT provider (D-147), push
 * to Expo (D-245), and each falls back to the console stub, as WhatsApp does.
 */
export function buildAdapters(
  env: Env,
  logger: AppLogger,
  phones?: PushSetup,
): NotificationAdapters {
  const stub = new ConsoleNotificationAdapter(logger);
  const email: NotificationAdapter =
    env.EMAIL_PROVIDER === "smtp"
      ? new SmtpEmailAdapter(smtpTransport(env), env.EMAIL_FROM, logger)
      : stub;
  const smsTransport = smsTransportFor(env);
  const sms: NotificationAdapter = smsTransport
    ? new GatewaySmsAdapter(smsTransport, logger)
    : stub;
  const push: NotificationAdapter = phones?.transport
    ? new PushNotificationAdapter(phones.transport, phones.devices, logger)
    : stub;
  // WhatsApp has no provider yet (D-244): it stays on the stub and `isLive` says so, so every WhatsApp
  // notice goes by email. A chosen provider becomes a `WhatsappTransport` wired here through
  // `TemplateWhatsappAdapter`, as SMS is through `GatewaySmsAdapter`.
  const live: Readonly<Record<ExternalChannel, boolean>> = {
    email: email !== stub,
    sms: sms !== stub,
    whatsapp: false,
    push: push !== stub,
  };
  const adapters: Readonly<Record<ExternalChannel, NotificationAdapter>> = {
    email,
    sms,
    whatsapp: stub,
    push,
  };
  return {
    for: (channel) => adapters[channel],
    isLive: (channel) => live[channel],
  };
}

/**
 * Module A notifications: queue → persist → send job → the per-channel adapter registry; in-app is
 * delivered as a readable row, every external channel sits behind the provider-neutral adapter (the
 * console stub, with email on SES/SMTP once EMAIL_PROVIDER=smtp). JobsModule and ConfigModule are
 * global, so JobQueue and ConfigService are available here. It also exports the one recipient query of
 * the staff alerts (StaffAlertRecipients, D-190 §4) and the one best-effort way to tell people of a change
 * (NoticeSender, D-265); a module that keeps its own record of whom it wrote to follows its messages
 * (NotificationFollowers, D-372), and what it holds of a guest is found and erased by SentMessagesRecord (D-394), and of an enquiry by SentMessages (D-395). Every principal reads their own in-app inbox at
 * `/me/notifications` (OwnNotificationsController, D-209). Resend reports bounces and complaints at
 * `/notifications/webhooks/resend`, which feeds the suppression list the send job checks (D-213). A
 * phone registers for pushes at `/me/push-device` (D-245).
 */
@Module({
  controllers: [
    NotificationController,
    OwnNotificationsController,
    NotificationPreferencesController,
    EmailDeliveryWebhookController,
    PushDeviceController,
  ],
  providers: [
    SentMessages,
    SentMessagesRecord,
    { provide: NotificationRepository, useClass: PrismaNotificationRepository },
    {
      provide: NOTIFICATION_ADAPTERS,
      useFactory: (
        env: Env,
        logger: AppLogger,
        transport: PushTransport | null,
        devices: PushDevicesRepository,
      ): NotificationAdapters => buildAdapters(env, logger, { transport, devices }),
      inject: [ENV, AppLogger, PUSH_TRANSPORT, PushDevicesRepository],
    },
    { provide: PUSH_TRANSPORT, useFactory: pushTransportFor, inject: [ENV] },
    PushDevicesRepository,
    PushDeviceService,
    PushReceiptsService,
    NotificationFollowers,
    NotificationSender,
    NotificationService,
    NoticeSender,
    OwnNotificationsRepository,
    NotificationPreferencesRepository,
    NotificationPreferencesService,
    OwnNotificationsService,
    StaffAlertRecipients,
    WebhookEventsRepository,
    EmailDeliveryRepository,
    EmailDeliveryService,
  ],
  exports: [
    NotificationService,
    NotificationFollowers,
    NoticeSender,
    StaffAlertRecipients,
    SentMessages,
    SentMessagesRecord,
  ],
})
export class NotificationModule {}

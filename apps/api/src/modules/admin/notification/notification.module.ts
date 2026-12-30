import type { ExternalChannel } from "@ampm/core";
import { Module } from "@nestjs/common";

import { AppLogger } from "../../../common/logger.service.js";
import { rebuiltOnChange } from "../../../common/provider-keys/rebuilt-on-change.js";
import { ProviderKeysStore } from "../../../common/provider-keys/provider-keys.store.js";
import { ENV, type Env } from "../../../env.js";
import { IdentityModule } from "../../../identity/identity.module.js";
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
import { KeptWords } from "./kept-words.js";
import { NoticeSender } from "./notice-sender.js";
import { NotificationFollowers } from "./notification-followers.js";
import { OneTimeCodeMessages } from "./one-time-code-messages.js";
import { NotificationController } from "./notification.controller.js";
import { NotificationRepository, PrismaNotificationRepository } from "./notification.repository.js";
import { NotificationSender } from "./notification-sender.service.js";
import { NotificationSweep } from "./notification-sweep.service.js";
import { NotificationService } from "./notification.service.js";
import { OwnNotificationsController } from "./own-notifications.controller.js";
import { OwnNotificationsRepository } from "./own-notifications.repository.js";
import { OwnNotificationsService } from "./own-notifications.service.js";
import { FailedMessages } from "./failed-messages.service.js";
import { GatewaySmsAdapter } from "./gateway-sms.adapter.js";
import { PUSH_TRANSPORT, pushTransportFor } from "./expo-push.transport.js";
import { PushDeviceController } from "./push-device.controller.js";
import { PushDeviceService } from "./push-device.service.js";
import { PushDevicesRepository } from "./push-devices.repository.js";
import { PushReceiptsService } from "./push-receipts.service.js";
import {
  PushNotificationAdapter,
  type PushDeviceStore,
  type PushTransportNow,
} from "./push.adapter.js";
import { SentMessagesRecord } from "./sent-messages.record.js";
import { SentMessages } from "./sent-messages.service.js";
import { smsTransportFor } from "./sms-transports.js";
import { SmtpEmailAdapter } from "./smtp-email.adapter.js";
import { smtpTransport } from "./smtp-transport.js";
import { StaffAlertRecipients } from "./staff-alert-recipients.js";
import { TemplateWhatsappAdapter } from "./whatsapp.adapter.js";
import { whatsappTransportFor } from "./whatsapp-cloud.transport.js";
import { WhatsappDeliveryWebhookController } from "./whatsapp-delivery-webhook.controller.js";
import { WhatsappDeliveryRepository } from "./whatsapp-delivery.repository.js";
import { WhatsappDeliveryService } from "./whatsapp-delivery.service.js";

/** The push provider of this moment, null while there is none, and the phones it sends to (D-245). */
export interface PushSetup {
  readonly transport: PushTransportNow;
  readonly devices: PushDeviceStore;
}

/** What each sender is made from: a change to one of these makes it again (D-436). */
const EMAIL_SETTINGS = [
  "EMAIL_PROVIDER",
  "EMAIL_FROM",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_USER",
  "SMTP_PASSWORD",
] as const satisfies readonly (keyof Env)[];
const SMS_SETTINGS = [
  "SMS_PROVIDER",
  "SMS_API_KEY",
  "SMS_SENDER_ID",
  "SMS_OTP_TEMPLATE",
  "SMS_HOTEL_FORM_TEMPLATE",
  "SMS_DLT_ENTITY_ID",
] as const satisfies readonly (keyof Env)[];
const WHATSAPP_SETTINGS = [
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
] as const satisfies readonly (keyof Env)[];

/** A made transport's adapter, or the console stub where there is no transport. */
const adapterOr = <T>(
  stub: NotificationAdapter,
  transport: T | null,
  wrap: (transport: T) => NotificationAdapter,
): NotificationAdapter => (transport ? wrap(transport) : stub);

/**
 * Email goes over SMTP when configured, SMS to the configured DLT provider (D-147), WhatsApp to Meta (D-438) and push to
 * Expo (D-245); each falls back to the console stub, and `isLive` then says so, which sends a WhatsApp notice by email
 * instead (D-244). The settings are read at every message, so a key that was just pasted holds for the next one.
 */
export function buildAdapters(
  env: Env,
  logger: AppLogger,
  phones?: PushSetup,
  lookForKeys: () => Promise<void> = () => Promise.resolve(),
): NotificationAdapters {
  const stub = new ConsoleNotificationAdapter(logger);
  const adapters: Readonly<Record<ExternalChannel, () => NotificationAdapter>> = {
    email: rebuiltOnChange(env, EMAIL_SETTINGS, () =>
      env.EMAIL_PROVIDER === "smtp"
        ? new SmtpEmailAdapter(smtpTransport(env), env.EMAIL_FROM, logger)
        : stub,
    ),
    sms: rebuiltOnChange(env, SMS_SETTINGS, () =>
      adapterOr(stub, smsTransportFor(env), (sms) => new GatewaySmsAdapter(sms, logger)),
    ),
    whatsapp: rebuiltOnChange(env, WHATSAPP_SETTINGS, () =>
      adapterOr(stub, whatsappTransportFor(env), (it) => new TemplateWhatsappAdapter(it, logger)),
    ),
    push: () =>
      phones
        ? adapterOr(
            stub,
            phones.transport(),
            (push) => new PushNotificationAdapter(push, phones.devices, logger),
          )
        : stub,
  };
  const isLive = (channel: ExternalChannel) => adapters[channel]() !== stub;
  return {
    for: (channel) => adapters[channel](),
    isLive,
    isLiveNow: async (channel) => {
      if (!isLive(channel)) await lookForKeys();
      return isLive(channel);
    },
  };
}

/**
 * Module A notifications: queue → persist → send job → the per-channel adapter registry; in-app is
 * delivered as a readable row, every external channel sits behind the provider-neutral adapter (the
 * console stub until its provider is configured). JobsModule and ConfigModule are
 * global, so JobQueue and ConfigService are available here. It also exports the one recipient query of
 * the staff alerts (StaffAlertRecipients, D-190 §4) and the one best-effort way to tell people of a change
 * (NoticeSender, D-265), and the one way a one-time code goes out (OneTimeCodeMessages, D-442); a module that keeps its own record of whom it wrote to follows its messages
 * (NotificationFollowers, D-372), and what it holds of a guest is found and erased by SentMessagesRecord (D-394), and of an enquiry by SentMessages (D-395). What did not arrive is told by FailedMessages (D-452). Every principal reads their own in-app inbox at
 * `/me/notifications` (OwnNotificationsController, D-209). Resend reports bounces and complaints at
 * `/notifications/webhooks/resend`, which feeds the suppression list the send job checks (D-213), and Meta what became
 * of a WhatsApp message at `/notifications/webhooks/whatsapp`, which goes by email when it could not be delivered
 * (D-439). A phone registers for pushes at `/me/push-device` (D-245).
 */
@Module({
  imports: [IdentityModule],
  controllers: [
    NotificationController,
    OwnNotificationsController,
    NotificationPreferencesController,
    EmailDeliveryWebhookController,
    WhatsappDeliveryWebhookController,
    PushDeviceController,
  ],
  providers: [
    FailedMessages,
    SentMessages,
    SentMessagesRecord,
    { provide: NotificationRepository, useClass: PrismaNotificationRepository },
    {
      provide: NOTIFICATION_ADAPTERS,
      useFactory: (
        env: Env,
        logger: AppLogger,
        transport: PushTransportNow,
        devices: PushDevicesRepository,
        keys: ProviderKeysStore,
      ): NotificationAdapters =>
        buildAdapters(env, logger, { transport, devices }, () => keys.refresh()),
      inject: [ENV, AppLogger, PUSH_TRANSPORT, PushDevicesRepository, ProviderKeysStore],
    },
    { provide: PUSH_TRANSPORT, useFactory: pushTransportFor, inject: [ENV] },
    PushDevicesRepository,
    PushDeviceService,
    PushReceiptsService,
    NotificationFollowers,
    KeptWords,
    NotificationSender,
    NotificationSweep,
    NotificationService,
    OneTimeCodeMessages,
    NoticeSender,
    OwnNotificationsRepository,
    NotificationPreferencesRepository,
    NotificationPreferencesService,
    OwnNotificationsService,
    StaffAlertRecipients,
    WebhookEventsRepository,
    EmailDeliveryRepository,
    EmailDeliveryService,
    WhatsappDeliveryRepository,
    WhatsappDeliveryService,
  ],
  exports: [
    FailedMessages,
    NotificationService,
    OneTimeCodeMessages,
    NotificationFollowers,
    NoticeSender,
    StaffAlertRecipients,
    SentMessages,
    SentMessagesRecord,
  ],
})
export class NotificationModule {}

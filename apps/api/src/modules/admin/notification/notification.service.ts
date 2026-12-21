import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import {
  errors,
  notificationView,
  page,
  renderTemplate,
  uuid,
  type ExternalChannel,
  type NotificationTemplate,
  type NotificationView,
  type RenderedContent,
} from "@ampm/core";
import type { Scope } from "@ampm/policy";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { recordScope } from "../../../db/scoping.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { ENV, type Env } from "../../../env.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../config/config.service.js";
import { noticeBeside } from "./client-notice-email.js";
import {
  DeliveryRefusedError,
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
  type NotificationResult,
} from "./notification.adapter.js";
import { renderVariablesOf, storedDataOf } from "./notification-data.js";
import { emailFallbackOf, recipientChannel } from "./notification-routing.js";
import {
  NotificationRepository,
  type NotificationRow,
  type StatusPatch,
} from "./notification.repository.js";
import { templateOf } from "./notification-template.js";
import {
  ADDRESSED_CHANNELS,
  canAdvance,
  checkExternal,
  externalChannel,
  gatedOf,
  type QueueNotification,
  type QueueResult,
} from "./notification-queue.js";
import { SendGates, type SendGate } from "./notification-send-gates.js";

export type { QueueNotification, QueueResult } from "./notification-queue.js";

/** The send job: loads the row and delivers it. The payload carries only the id (nothing in Redis is the only copy). */
export const sendNotificationJob = defineJob(
  "notification.send",
  z.object({ notificationId: uuid }),
);

interface NotificationList {
  readonly items: NotificationView[];
  readonly nextCursor: string | null;
}

/** A notification as its recipient sees it; the own inbox (OwnNotificationsService) shares it. */
export function toNotificationView(row: NotificationRow): NotificationView {
  return {
    id: row.id,
    channel: row.channel,
    templateKey: row.templateKey,
    status: row.status,
    entityType: row.entityType,
    entityId: row.entityId,
    createdAt: row.createdAt.toISOString(),
    sentAt: row.sentAt ? row.sentAt.toISOString() : null,
    deliveredAt: row.deliveredAt ? row.deliveredAt.toISOString() : null,
  };
}

/**
 * Module A notifications. `queue` routes the notice by the recipient's preferences and WhatsApp
 * opt-in (`recipientChannel`, D-211), writes a `queued`
 * row and enqueues the send job; the job renders the message, delivers an in-app notification by
 * marking it delivered (the readable row is the delivery) and every other channel through the
 * provider-neutral adapter, advancing the status. Idempotent: the send job is keyed on the row id
 * and only ever runs on a still-`queued` row, so a replay is a no-op (D-031).
 *
 * @example
 * await this.notifications.queue({ recipientType: "user", recipientId, channel: "in_app",
 *   eventType: "enquiry.updated", templateKey: "enquiry.updated", entityType: "hotel_enquiry", entityId });
 */
@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly gates = new SendGates();

  constructor(
    private readonly repository: NotificationRepository,
    private readonly jobs: JobQueue,
    private readonly config: ConfigService,
    private readonly logger: AppLogger,
    @Inject(NOTIFICATION_ADAPTERS) private readonly adapters: NotificationAdapters,
    @Inject(ENV) private readonly env: Pick<Env, "WEB_APP_URL">,
  ) {}

  onModuleInit(): void {
    this.jobs.register(
      sendNotificationJob,
      (payload) => this.deliver(payload.notificationId),
      // After every delivery attempt has failed the job dead-letters: mark the row failed and clear
      // its render variables so no invite token is held at rest on a permanently-queued row (D-044).
      (payload) => this.failIfQueued(payload.notificationId),
    );
  }

  /**
   * Registers the gate the send path asks before it sends a notification whose template key starts with
   * `prefix`; one that answers false is dropped (D-188 §5: the hotel form's kill switch).
   *
   * @example
   * notifications.registerSendGate("hotel_form.", (notification) => gate.admits(notification));
   */
  registerSendGate(prefix: string, gate: SendGate): void {
    this.gates.register(prefix, gate);
  }

  async queue(input: QueueNotification): Promise<QueueResult> {
    checkExternal(input);
    const result = await this.queueOne(input);
    if (input.channel === "in_app") {
      await this.queueBeside(input, "push");
      await this.queueBeside(input, "email");
    }
    return result;
  }

  /**
   * The push that goes with an in-app notice to the person's phones (D-245), and the email that goes with
   * a client's (D-250), whoever sends it: only the notices with such a wording have one. An extra, so a
   * failure to queue it is logged and never fails the notice or its caller.
   */
  private async queueBeside(input: QueueNotification, channel: "push" | "email"): Promise<void> {
    try {
      const beside = await noticeBeside(input, channel, this.repository, this.env.WEB_APP_URL);
      if (beside) await this.queueOne(beside);
    } catch {
      this.logger.warn(`notification.${channel}_not_queued`, { templateKey: input.templateKey });
    }
  }

  private async queueOne(input: QueueNotification): Promise<QueueResult> {
    if (input.channel === "push" && !(await this.pushReady(input))) return { suppressed: true };
    const whatsappReady =
      input.channel === "whatsapp" && (await this.whatsappReady(input.templateKey));
    const channel = await recipientChannel(input, this.repository, whatsappReady);
    if (channel === null) return { suppressed: true };
    const row = await this.repository.create({
      recipientType: input.recipientType,
      recipientId: input.recipientId,
      channel,
      templateKey: input.templateKey,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      data: storedDataOf(input.variables, input.gateRef),
      recipientAddress: input.recipientType === "external" ? input.recipientAddress : null,
      replyTo: input.replyTo ?? null,
    });
    await this.enqueueSend(row);
    return { suppressed: false, notificationId: row.id };
  }

  /**
   * Hands the row to the send job. A queue that refuses it (Redis unreachable) leaves a row no job will
   * ever send, dead-letter or clear, holding its render data (a link), address and Reply-To at rest; so
   * the row fails now, all three cleared, and the caller gets the error (D-188 §4).
   */
  private async enqueueSend(row: NotificationRow): Promise<void> {
    try {
      await this.jobs.enqueue(
        sendNotificationJob,
        { notificationId: row.id },
        // '.' separator, not ':': BullMQ refuses a custom jobId containing ':' (bullmq.driver.ts, A1).
        { idempotencyKey: `notification.send.${row.id}` },
      );
    } catch (error) {
      const fields = { templateKey: row.templateKey, channel: row.channel };
      this.logger.warn("notification.enqueue_failed", fields);
      await this.failIfQueued(row.id).catch(() => {
        this.logger.error("notification.enqueue_failed_not_cleared", fields);
      });
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  async listOwn(
    principal: Principal,
    scope: Scope,
    query: { limit: number; cursor?: string },
  ): Promise<NotificationList> {
    const result = await this.repository.listForRecipient(
      recordScope(principal, scope),
      query.limit,
      query.cursor,
    );
    return page(notificationView).parse({
      items: result.rows.map(toNotificationView),
      nextCursor: result.nextCursor,
    });
  }

  private async deliver(notificationId: string): Promise<void> {
    const row = await this.repository.findById(notificationId);
    if (!row || row.status !== "queued") return;
    if (!(await this.gates.admits(gatedOf(row)))) {
      // Dropped at send time: never sent, and its render data, address and Reply-To are cleared now.
      this.logger.info("notification.dropped", {
        templateKey: row.templateKey,
        channel: row.channel,
      });
      await this.advance(row, { status: "failed", clearData: true });
      return;
    }
    // Leaving `queued` also clears the row's render variables: they may carry a single-use invite
    // link, and are only needed while the row is still queued and re-renderable. A replay runs only on
    // a queued row, so this stays deterministic while holding the token at rest for sub-seconds (D-044).
    if (row.channel === "in_app") {
      await this.advance(row, { status: "delivered", deliveredAt: new Date(), clearData: true });
      return;
    }
    const channel = externalChannel(row.channel);
    const variables = renderVariablesOf(row.data);
    const content = channel ? await this.render(row.templateKey, channel, variables) : null;
    if (!channel || !content) {
      await this.advance(row, { status: "failed", clearData: true });
      return;
    }
    await this.dispatch(row, channel, content, variables);
  }

  /** Resolves the address, dispatches through the channel's adapter, and advances the row (5.3). */
  private async dispatch(
    row: NotificationRow,
    channel: ExternalChannel,
    content: RenderedContent,
    variables: Readonly<Record<string, string>>,
  ): Promise<void> {
    // Email and SMS need a delivery address; resolve it here (adapters never read persistence) and fail
    // closed when the recipient has none, or when it is one AMPM no longer emails (D-213), rather than
    // hand the adapter an unsendable message. A failed row is never retried, so nothing reaches the
    // provider.
    const address = await this.addressFor(channel, row);
    const refusal = await this.refusal(channel, address);
    if (refusal) {
      this.logger.warn(refusal, { templateKey: row.templateKey, channel });
      await this.failWithFallback(row);
      return;
    }
    let result: NotificationResult;
    try {
      result = await this.adapters.for(channel).send({
        channel,
        recipientType: row.recipientType,
        recipientId: row.recipientId,
        address,
        ...(row.replyTo ? { replyTo: row.replyTo } : {}),
        templateKey: row.templateKey,
        content,
        variables,
        notice: { id: row.id, entityType: row.entityType, entityId: row.entityId },
      });
    } catch (error) {
      await this.sendFailed(row, channel, error);
      return;
    }
    await this.advance(row, {
      status: "sent",
      providerRef: result.providerRef,
      sentAt: new Date(),
      clearData: true,
    });
  }

  /**
   * A send that threw. The provider's final no (a WhatsApp template it rejected, a number not on
   * WhatsApp) cannot be helped by a retry, so the notice goes by email now (D-244). Any other failure is
   * transient (SMTP blips, provider outages): rethrown so the job retries with backoff. Only after every
   * attempt fails does the job dead-letter, where `failIfQueued` marks the row failed and clears its
   * render variables (B2, D-044); the row stays `queued` and re-renderable across the retries.
   */
  private async sendFailed(row: NotificationRow, channel: ExternalChannel, error: unknown) {
    const fields = { templateKey: row.templateKey, channel };
    if (error instanceof DeliveryRefusedError) {
      this.logger.warn("notification.send_refused", fields);
      await this.failWithFallback(row);
      return;
    }
    this.logger.warn("notification.send_failed", fields);
    throw error instanceof Error ? error : new Error(String(error));
  }

  /** Why an email or SMS cannot go: it has no address, or a bounce or complaint suppressed it. */
  private async refusal(channel: ExternalChannel, address: string | null): Promise<string | null> {
    if (channel !== "push" && !address) return "notification.no_address";
    if (channel === "email" && address && (await this.repository.isEmailSuppressed(address))) {
      return "notification.address_suppressed";
    }
    return null;
  }

  /**
   * The address a channel delivers to: the email for email, the mobile for SMS, none otherwise. An
   * external recipient's is the one the row was queued with; a user's is read from their record.
   */
  private async addressFor(channel: ExternalChannel, row: NotificationRow): Promise<string | null> {
    if (row.recipientType === "external") {
      return ADDRESSED_CHANNELS.includes(channel) ? row.recipientAddress : null;
    }
    if (channel === "email") return this.repository.recipientEmail(row.recipientId);
    if (channel === "sms" || channel === "whatsapp") {
      return this.repository.recipientPhone(row.recipientId);
    }
    return null;
  }

  /** Renders the channel's content; returns null (and logs the names) when it is absent or incomplete. */
  private async render(
    templateKey: string,
    channel: ExternalChannel,
    variables: Readonly<Record<string, string>>,
  ): Promise<RenderedContent | null> {
    const template = await this.templateFor(templateKey);
    const rendered = template ? renderTemplate(template, channel, variables) : null;
    if (!rendered || !rendered.content || rendered.missing.length > 0) {
      this.logger.warn("notification.render_failed", {
        templateKey,
        channel,
        missing: rendered ? rendered.missing.join(",") : "<template>",
      });
      return null;
    }
    return rendered.content;
  }

  private async templateFor(templateKey: string): Promise<NotificationTemplate | undefined> {
    return templateOf(await this.config.get("notification.templates"), templateKey);
  }

  /**
   * Whether a notice of this template can go by WhatsApp (D-244): a provider is live and the template has
   * a WhatsApp version, named as approved on AMPM's WhatsApp Business account.
   */
  private async whatsappReady(templateKey: string): Promise<boolean> {
    if (!this.adapters.isLive("whatsapp")) return false;
    const template = await this.templateFor(templateKey);
    return (template?.whatsapp?.providerTemplateId.trim() ?? "") !== "";
  }

  /** Whether a push can go: a live provider, a push wording, and a phone the person turned it on for. */
  private async pushReady(input: QueueNotification): Promise<boolean> {
    if (input.recipientType !== "user" || !this.adapters.isLive("push")) return false;
    if (!(await this.templateFor(input.templateKey))?.push) return false;
    return this.repository.hasPushDevice(input.recipientId);
  }

  /**
   * Fails a queued row; a WhatsApp notice is first queued again by email, with the same render data, so
   * the client still hears (D-244). The fallback is best-effort: a failure to queue it is logged.
   */
  private async failWithFallback(row: NotificationRow): Promise<void> {
    if (row.channel === "whatsapp" && row.recipientType === "user") {
      try {
        const fallback = await this.repository.create(emailFallbackOf(row));
        await this.enqueueSend(fallback);
        this.logger.info("notification.whatsapp_fell_back", { templateKey: row.templateKey });
      } catch {
        this.logger.warn("notification.whatsapp_fallback_failed", { templateKey: row.templateKey });
      }
    }
    await this.advance(row, { status: "failed", clearData: true });
  }

  /**
   * The job's dead-letter handler (every send attempt failed), and the end of a row whose job the queue
   * refused: marks the still-`queued` row failed and clears its render variables (the invite token), an
   * external recipient's address and the Reply-To. A no-op if the row has since left `queued`.
   */
  private async failIfQueued(notificationId: string): Promise<void> {
    const row = await this.repository.findById(notificationId);
    if (!row || row.status !== "queued") return;
    await this.failWithFallback(row);
  }

  private async advance(row: NotificationRow, patch: StatusPatch): Promise<void> {
    if (!canAdvance(row.status, patch.status)) {
      throw errors.conflict(`notification ${row.id} cannot move ${row.status} to ${patch.status}`);
    }
    await this.repository.updateStatus(row.id, patch);
  }
}

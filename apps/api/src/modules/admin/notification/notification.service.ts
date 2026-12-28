import { Inject, Injectable } from "@nestjs/common";
import { notificationView, page, type NotificationView } from "@ampm/core";
import type { Scope } from "@ampm/policy";

import { AppLogger } from "../../../common/logger.service.js";
import { recordScope } from "../../../db/scoping.js";
import { ENV, type Env } from "../../../env.js";
import type { Principal } from "../../../policy/principal.types.js";
import { noticeBeside } from "./notice-email.js";
import { storedDataOf } from "./notification-data.js";
import { checkExternal, type QueueNotification, type QueueResult } from "./notification-queue.js";
import { NotificationRepository, type NotificationRow } from "./notification.repository.js";
import { recipientChannel } from "./notification-routing.js";
import type { SendGate } from "./notification-send-gates.js";
import { NotificationSender } from "./notification-sender.service.js";

export type { QueueNotification, QueueResult } from "./notification-queue.js";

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
 * row and enqueues the send job, which `NotificationSender` runs. Idempotent: the job is keyed on the
 * row id and only ever sends a still-`queued` row, so a replay is a no-op (D-031).
 *
 * @example
 * await this.notifications.queue({ recipientType: "user", recipientId, channel: "in_app",
 *   eventType: "enquiry.updated", templateKey: "enquiry.updated", entityType: "hotel_enquiry", entityId });
 */
@Injectable()
export class NotificationService {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly sender: NotificationSender,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Pick<Env, "WEB_APP_URL">,
  ) {}

  /**
   * Registers the gate the send path asks before it sends a notification whose template key starts with
   * `prefix`; one that answers false is dropped (D-188 §5: the hotel form's kill switch).
   *
   * @example
   * notifications.registerSendGate("hotel_form.", (notification) => gate.admits(notification));
   */
  registerSendGate(prefix: string, gate: SendGate): void {
    this.sender.registerGate(prefix, gate);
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
   * it (D-250, D-253), whoever sends it: only the notices with such a wording have one. An extra, so a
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
    if (input.channel === "push" && !(await this.sender.isPushReady(input)))
      return { suppressed: true };
    const whatsappReady =
      input.channel === "whatsapp" && (await this.sender.isWhatsappReady(input.templateKey));
    const channel = await recipientChannel(input, this.repository, whatsappReady);
    if (channel === null) return { suppressed: true };
    const row = await this.repository.create({
      recipientType: input.recipientType,
      recipientId: input.recipientId,
      channel,
      templateKey: input.templateKey,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      // Never empty for WhatsApp: a row whose words were taken away is told by it (`StatusPatch.kept`).
      data: storedDataOf(input.variables, input.gateRef) ?? (channel === "whatsapp" ? {} : null),
      recipientAddress: input.recipientType === "external" ? input.recipientAddress : null,
      replyTo: input.replyTo ?? null,
    });
    await this.sender.enqueue(row);
    return { suppressed: false, notificationId: row.id };
  }

  /**
   * Whether a message of this template can go by WhatsApp: AMPM has a provider, which approved its wording (D-244).
   *
   * @example
   * await notifications.isWhatsappReady("guest_message.invitation"); // false: AMPM has no provider yet
   */
  isWhatsappReady(templateKey: string): Promise<boolean> {
    return this.sender.isWhatsappReady(templateKey);
  }

  /**
   * Which of these addresses AMPM no longer writes to, after a bounce or a complaint (D-213), in small letters.
   *
   * @example
   * const gone = await notifications.suppressedAmong(["Priya@example.com"]); // Set { "priya@example.com" }
   */
  suppressedAmong(addresses: readonly string[]): Promise<ReadonlySet<string>> {
    return this.repository.suppressedAmong(addresses);
  }

  /**
   * Whether somebody was sent this on WhatsApp since `since` and it isn't known to have arrived.
   *
   * @example
   * await notifications.hasMissedWhatsapp(userId, CODE_TEMPLATE, quarterOfAnHourAgo); // send the next one by SMS
   */
  hasMissedWhatsapp(recipientId: string, templateKey: string, since: Date): Promise<boolean> {
    return this.repository.hasMissedWhatsapp(recipientId, templateKey, since);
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
}

import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import {
  CONFIG_REGISTRY,
  errors,
  notificationView,
  page,
  renderTemplate,
  uuid,
  type ExternalChannel,
  type NotificationChannel,
  type NotificationStatus,
  type NotificationView,
  type RenderedContent,
} from "@ampm/core";
import type { Scope } from "@ampm/policy";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { recordScope } from "../../../db/scoping.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../config/config.service.js";
import {
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
  type NotificationResult,
} from "./notification.adapter.js";
import { gateRefOf, renderVariablesOf, storedDataOf } from "./notification-data.js";
import { recipientChannel } from "./notification-routing.js";
import {
  NotificationRepository,
  type NotificationRow,
  type StatusPatch,
} from "./notification.repository.js";
import { SendGates, type GatedNotification, type SendGate } from "./notification-send-gates.js";

/** The send job: loads the row and delivers it. The payload carries only the id (nothing in Redis is the only copy). */
export const sendNotificationJob = defineJob(
  "notification.send",
  z.object({ notificationId: uuid }),
);

/** A user or a guest token: the delivery address is read from their record when the message is sent. */
interface RecordRecipient {
  readonly recipientType: "user" | "guest";
  readonly recipientId: string;
}

/**
 * Someone outside AMPM (D-188 §5), such as the contact AMPM entered for a hotel: `recipientId` is the
 * record the message is about (a hotel information request's id) and `recipientAddress` the address it
 * goes to (an email address for email, a mobile for SMS). The address is held, RESTRICTED-CONTACT, only
 * until the row leaves `queued`; no channel preference applies, as there is no user to hold one.
 */
interface ExternalRecipient {
  readonly recipientType: "external";
  readonly recipientId: string;
  readonly recipientAddress: string;
}

/** What a caller asks to notify someone of; `eventType` keys the per-user channel preference. */
interface NotificationMessage {
  readonly channel: NotificationChannel;
  readonly eventType: string;
  readonly templateKey: string;
  readonly entityType?: string | null;
  readonly entityId?: string | null;
  /** Per-notification render variables (e.g. the activation link); stored server-only on the row. */
  readonly variables?: Readonly<Record<string, string>>;
  /**
   * A security message the person must get whatever their preferences say (a sign-in code, D-147):
   * it skips the per-user channel preference.
   */
  readonly required?: boolean;
  /**
   * The email's Reply-To (D-188 §5: hotel-form email uses `hotel_form.policy.replyTo`); held on the row
   * until it leaves `queued`, as the render variables are.
   */
  readonly replyTo?: string;
  /**
   * A non-secret reference the send gate of the template's family compares at send time (D-188 §5: a
   * hotel form link email carries its link's generation, so a link reissued meanwhile is never sent).
   * Held with the render variables until the row leaves `queued`; never rendered or handed to an adapter.
   */
  readonly gateRef?: string;
}

/**
 * A notification to queue: who it goes to and what it says.
 *
 * @example
 * await notifications.queue({ recipientType: "external", recipientId: request.id,
 *   recipientAddress: request.recipientEmail, channel: "email", eventType: "hotel_form.link",
 *   templateKey: "hotel_form.link", variables, ...(policy.replyTo ? { replyTo: policy.replyTo } : {}) });
 */
export type QueueNotification = (RecordRecipient | ExternalRecipient) & NotificationMessage;

export type QueueResult = { suppressed: true } | { suppressed: false; notificationId: string };

interface NotificationList {
  readonly items: NotificationView[];
  readonly nextCursor: string | null;
}

/** The mechanics the status may move through; a notification is not a policy-governed transition (§7). */
const ADVANCES: Record<NotificationStatus, readonly NotificationStatus[]> = {
  queued: ["sent", "delivered", "failed"],
  sent: ["delivered", "failed"],
  delivered: ["read"],
  failed: [],
  read: [],
};

function canAdvance(from: NotificationStatus, to: NotificationStatus): boolean {
  return ADVANCES[from].includes(to);
}

/** The channels an external recipient's address can serve: an email address, or a mobile for SMS. */
const ADDRESSED_CHANNELS: readonly NotificationChannel[] = ["email", "sms"];

/** An external recipient needs an address, on a channel that delivers to one (fails closed, D-188 §5). */
function checkExternal(input: QueueNotification): void {
  if (input.recipientType !== "external") return;
  if (input.recipientAddress.trim() === "") {
    throw errors.internal("An external notification needs the recipient's address");
  }
  if (!ADDRESSED_CHANNELS.includes(input.channel)) {
    throw errors.internal(`An external notification cannot go by ${input.channel}`);
  }
}

/** The channels delivered through the adapter; in-app is delivered by the service, so it maps to null. */
function externalChannel(channel: NotificationChannel): ExternalChannel | null {
  return channel === "email" || channel === "sms" || channel === "whatsapp" || channel === "push"
    ? channel
    : null;
}

/**
 * What a send gate reads of a row: what it is and is about, and its gate reference; never its address
 * or render variables.
 */
function gatedOf(row: NotificationRow): GatedNotification {
  return {
    templateKey: row.templateKey,
    recipientType: row.recipientType,
    recipientId: row.recipientId,
    channel: row.channel,
    entityType: row.entityType,
    entityId: row.entityId,
    gateRef: gateRefOf(row.data),
  };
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
    const channel = await recipientChannel(input, this.repository);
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
      await this.advance(row, { status: "failed", clearData: true });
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
      });
    } catch (error) {
      // A failed external send is transient and retryable (SMTP blips, provider outages): rethrow so
      // the job retries with backoff. Only after every attempt fails does the job dead-letter, where
      // `failPermanently` marks the row failed and clears its render variables (B2, D-044). The row
      // stays `queued` and re-renderable across the retries.
      this.logger.warn("notification.send_failed", { templateKey: row.templateKey, channel });
      throw error instanceof Error ? error : new Error(String(error));
    }
    await this.advance(row, {
      status: "sent",
      providerRef: result.providerRef,
      sentAt: new Date(),
      clearData: true,
    });
  }

  /** Why an email or SMS cannot go: it has no address, or a bounce or complaint suppressed it. */
  private async refusal(channel: ExternalChannel, address: string | null): Promise<string | null> {
    if ((channel === "email" || channel === "sms") && !address) return "notification.no_address";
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
    if (channel === "sms") return this.repository.recipientPhone(row.recipientId);
    return null;
  }

  /** Renders the channel's content; returns null (and logs the names) when it is absent or incomplete. */
  private async render(
    templateKey: string,
    channel: ExternalChannel,
    variables: Readonly<Record<string, string>>,
  ): Promise<RenderedContent | null> {
    const templates = await this.config.get("notification.templates");
    // A template added in code after a database was seeded is not in its stored copy yet (the seed never
    // overwrites a value the Super Admin may have edited), so fall back to the code default for that key.
    const template =
      templates[templateKey] ?? CONFIG_REGISTRY["notification.templates"].default[templateKey];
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

  /**
   * The job's dead-letter handler (every send attempt failed), and the end of a row whose job the queue
   * refused: marks the still-`queued` row failed and clears its render variables (the invite token), an
   * external recipient's address and the Reply-To. A no-op if the row has since left `queued`.
   */
  private async failIfQueued(notificationId: string): Promise<void> {
    const row = await this.repository.findById(notificationId);
    if (!row || row.status !== "queued") return;
    await this.advance(row, { status: "failed", clearData: true });
  }

  private async advance(row: NotificationRow, patch: StatusPatch): Promise<void> {
    if (!canAdvance(row.status, patch.status)) {
      throw errors.conflict(`notification ${row.id} cannot move ${row.status} to ${patch.status}`);
    }
    await this.repository.updateStatus(row.id, patch);
  }
}

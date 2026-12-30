import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import {
  errors,
  renderTemplate,
  uuid,
  type ExternalChannel,
  type NotificationTemplate,
  type RenderedContent,
} from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { ConfigService } from "../config/config.service.js";
import {
  DeliveryRefusedError,
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
  type NotificationResult,
} from "./notification.adapter.js";
import { isPastUse } from "./notification-age.js";
import { renderVariablesOf } from "./notification-data.js";
import {
  NotificationFollowers,
  type NotificationMove,
  type SendFailure,
} from "./notification-followers.js";
import {
  ADDRESSED_CHANNELS,
  canAdvance,
  externalChannel,
  gatedOf,
  type QueueNotification,
} from "./notification-queue.js";
import {
  NotificationRepository,
  type NotificationRow,
  type StatusPatch,
} from "./notification.repository.js";
import { KeptWords } from "./kept-words.js";
import { emailFallbackOf, hasEmailToo } from "./notification-routing.js";
import { SendGates, type SendGate } from "./notification-send-gates.js";
import { templateOf } from "./notification-template.js";

/**
 * The send job: loads the row and delivers it. The payload carries only the id (nothing in Redis is the only copy). Five
 * tries within two and a half minutes (D-452): a mail server that is away for a minute costs nobody a message, and the
 * last try still comes while a one-time code holds. Five at a time (D-453), so that a sign-in code doesn't wait behind a
 * message whose provider is slow to answer.
 */
export const sendNotificationJob = defineJob(
  "notification.send",
  z.object({ notificationId: uuid }),
  { attempts: 5, backoffMs: 10_000, concurrency: 5 },
);

/**
 * The same for a message to a wedding's guest (D-372), in a queue of its own: a wedding writes to hundreds of homes at
 * once, and a sign-in code must not wait behind them. It keeps to its share of what the mail server takes in a second.
 */
export const sendGuestNotificationJob = defineJob(
  "notification.send_guest",
  z.object({ notificationId: uuid }),
  { attempts: 5, backoffMs: 5000, concurrency: 5 },
);

const sendJobOf = ({ recipientType }: Pick<NotificationRow, "recipientType">) =>
  recipientType === "guest" ? sendGuestNotificationJob : sendNotificationJob;

/** One job for one row, whoever hands it over. '.' and not ':': BullMQ refuses a custom jobId with ':' (A1). */
const sendKeyOf = ({ id }: Pick<NotificationRow, "id">) => `notification.send.${id}`;

/** What the log says of a message that has nowhere to go. */
const REFUSALS = {
  no_address: "notification.no_address",
  suppressed: "notification.address_suppressed",
  refused: "notification.no_provider",
} as const;

/**
 * The send path of a queued notification (`NotificationService.queue` writes the row): the job asks its gate, renders
 * the message, and hands it to the channel's provider-neutral adapter, or marks an in-app one delivered (the readable
 * row is the delivery). It moves the row's status, and tells whoever follows it in the same transaction. Only a row
 * that is still `queued` is ever sent, so a replay is a no-op (D-031).
 */
@Injectable()
export class NotificationSender implements OnModuleInit {
  private readonly gates = new SendGates();

  constructor(
    private readonly repository: NotificationRepository,
    private readonly jobs: JobQueue,
    private readonly config: ConfigService,
    private readonly logger: AppLogger,
    @Inject(NOTIFICATION_ADAPTERS) private readonly adapters: NotificationAdapters,
    @Inject(ENV) private readonly env: Pick<Env, "GUEST_MESSAGES_PER_SECOND">,
    private readonly followers: NotificationFollowers,
    private readonly words: KeptWords,
  ) {}

  onModuleInit(): void {
    const { policy, ...guestJob } = sendGuestNotificationJob;
    const perSecond = this.env.GUEST_MESSAGES_PER_SECOND;
    for (const job of [
      sendNotificationJob,
      { ...guestJob, policy: { ...policy, perSecond } },
    ] as const) {
      this.jobs.register(
        job,
        (payload) => this.deliver(payload.notificationId),
        // After every delivery attempt has failed the job dead-letters: mark the row failed and clear
        // its render variables so no invite token is held at rest on a permanently-queued row (D-044).
        (payload) => this.failIfQueued(payload.notificationId),
      );
    }
  }

  /** Registers the gate asked before a notification is sent (`NotificationService.registerSendGate`). */
  registerGate(prefix: string, gate: SendGate): void {
    this.gates.register(prefix, gate);
  }

  /**
   * Hands the row to the send job. A queue that refuses it (Redis unreachable) leaves a row no job will
   * ever send, dead-letter or clear, holding its render data (a link), address and Reply-To at rest; so
   * the row fails now, all three cleared, and the caller gets the error (D-188 §4).
   */
  async enqueue(row: NotificationRow): Promise<void> {
    try {
      const idempotencyKey = sendKeyOf(row);
      await this.jobs.enqueue(sendJobOf(row), { notificationId: row.id }, { idempotencyKey });
    } catch (error) {
      const fields = { templateKey: row.templateKey, channel: row.channel };
      this.logger.warn("notification.enqueue_failed", fields);
      await this.failIfQueued(row.id).catch(() => {
        this.logger.error("notification.enqueue_failed_not_cleared", fields);
      });
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  /** Hands over a row that still waits, unless its job is there after all (D-452); answers whether it was lost. */
  enqueueIfLost(row: Pick<NotificationRow, "id" | "recipientType">): Promise<boolean> {
    return this.jobs.enqueueIfLost(sendJobOf(row), { notificationId: row.id }, sendKeyOf(row));
  }

  private async deliver(notificationId: string): Promise<void> {
    const row = await this.repository.findById(notificationId);
    if (!row || row.status !== "queued") return;
    if (isPastUse(row, new Date())) {
      const { templateKey, channel } = row;
      this.logger.warn("notification.too_late", { templateKey, channel });
      await this.fail(row, "gave_up");
      return;
    }
    if (!(await this.gates.admits(gatedOf(row)))) {
      // Dropped at send time: never sent, and its render data, address and Reply-To are cleared now.
      this.logger.info("notification.dropped", {
        templateKey: row.templateKey,
        channel: row.channel,
      });
      await this.fail(row, "dropped");
      return;
    }
    // Leaving `queued` also clears the row's render variables: they may carry a single-use invite
    // link, and are only needed while the row is still queued and re-renderable. A replay runs only on
    // a queued row, so this stays deterministic while holding the token at rest for sub-seconds (D-044).
    // A WhatsApp message keeps them sealed until Meta reports on it (`KeptWords`, D-439).
    if (row.channel === "in_app") {
      const at = new Date();
      const patch = { status: "delivered", deliveredAt: at, clearData: true } as const;
      await this.advance(row, patch, { to: "delivered", at });
      return;
    }
    const channel = externalChannel(row.channel);
    const variables = renderVariablesOf(row.data);
    const content = channel ? await this.render(row.templateKey, channel, variables) : null;
    if (!channel || !content) {
      await this.fail(row, "gave_up");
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
      this.logger.warn(REFUSALS[refusal], { templateKey: row.templateKey, channel });
      await this.failWithFallback(row, refusal);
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
    const sentAt = new Date();
    const { providerRef } = result;
    const kept = this.words.keep(row);
    const sent = { status: "sent", providerRef, sentAt, clearData: true } as const;
    const patch = kept ? { ...sent, kept } : sent;
    await this.advance(row, patch, { to: "sent", at: sentAt });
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
      await this.failWithFallback(row, "refused");
      return;
    }
    this.logger.warn("notification.send_failed", fields);
    throw error instanceof Error ? error : new Error(String(error));
  }

  /**
   * Why a message cannot go: it has no address, a bounce or complaint suppressed it, or it is a WhatsApp notice and its
   * keys are gone since it was queued, so that it goes by email (D-244) and not to the stand-in, which sends nothing.
   */
  private async refusal(
    channel: ExternalChannel,
    address: string | null,
  ): Promise<keyof typeof REFUSALS | null> {
    if (channel !== "push" && !address) return "no_address";
    const isLive = await this.adapters.isLiveNow(channel);
    if (channel === "whatsapp" && !isLive) return "refused";
    if (channel === "email" && address && (await this.repository.isEmailSuppressed(address))) {
      return "suppressed";
    }
    return null;
  }

  /**
   * The address a channel delivers to: the email for email, the mobile for SMS, none otherwise. An
   * external recipient's is the one the row was queued with; a user's and a guest's are read from their record.
   */
  private async addressFor(channel: ExternalChannel, row: NotificationRow): Promise<string | null> {
    if (row.recipientType === "external") {
      return ADDRESSED_CHANNELS.includes(channel) ? row.recipientAddress : null;
    }
    if (row.recipientType === "guest") {
      const contact = await this.repository.guestContact(row.recipientId);
      return (channel === "email" ? contact?.email : contact?.phone) ?? null;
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
  async isWhatsappReady(templateKey: string): Promise<boolean> {
    if (!this.adapters.isLive("whatsapp")) return false;
    const template = await this.templateFor(templateKey);
    return (template?.whatsapp?.providerTemplateId.trim() ?? "") !== "";
  }

  /** Whether a push can go: a live provider, a push wording, and a phone the person turned it on for. */
  async isPushReady(input: QueueNotification): Promise<boolean> {
    if (input.recipientType !== "user" || !this.adapters.isLive("push")) return false;
    if (!(await this.templateFor(input.templateKey))?.push) return false;
    return this.repository.hasPushDevice(input.recipientId);
  }

  /**
   * Fails a queued row; a WhatsApp notice is first queued again by email, with the same render data, so
   * the client still hears (D-244), and so does a guest who has an address (D-372). The fallback is best-effort: a
   * failure to queue it is logged.
   */
  private async failWithFallback(row: NotificationRow, why: SendFailure): Promise<void> {
    let isRerouted = false;
    if (row.channel === "whatsapp" && (await hasEmailToo(row, this.repository))) {
      try {
        const fallback = await this.repository.create(emailFallbackOf(row));
        await this.enqueue(fallback);
        isRerouted = true;
        this.logger.info("notification.whatsapp_fell_back", { templateKey: row.templateKey });
      } catch {
        this.logger.warn("notification.whatsapp_fallback_failed", { templateKey: row.templateKey });
      }
    }
    const patch = { status: "failed", clearData: true } as const;
    await this.advance(row, patch, isRerouted ? { to: "rerouted" } : { to: "failed", why });
  }

  private fail(row: NotificationRow, why: SendFailure): Promise<void> {
    return this.advance(row, { status: "failed", clearData: true }, { to: "failed", why });
  }

  /**
   * The job's dead-letter handler (every send attempt failed), and the end of a row whose job the queue
   * refused: marks the still-`queued` row failed and clears its render variables (the invite token), an
   * external recipient's address and the Reply-To. A no-op if the row has since left `queued`.
   */
  private async failIfQueued(notificationId: string): Promise<void> {
    const row = await this.repository.findById(notificationId);
    if (!row || row.status !== "queued") return;
    await this.failWithFallback(row, "gave_up");
  }

  /** Moves the row, and tells whoever follows messages like it in the same transaction. */
  private async advance(
    row: NotificationRow,
    patch: StatusPatch,
    move: NotificationMove,
  ): Promise<void> {
    if (!canAdvance(row.status, patch.status)) {
      throw errors.conflict(`notification ${row.id} cannot move ${row.status} to ${patch.status}`);
    }
    const follower = this.followers.of(row.templateKey);
    if (follower)
      await this.repository.updateStatus(row.id, patch, (tx) => follower(row, move, tx));
    else await this.repository.updateStatus(row.id, patch);
  }
}

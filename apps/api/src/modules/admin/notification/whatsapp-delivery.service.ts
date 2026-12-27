import { Inject, Injectable, type OnApplicationBootstrap } from "@nestjs/common";
import { errors } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { WebhookEventsRepository } from "../../../common/webhooks/webhook-events.repository.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { KeptWords, WORDS_KEPT_FOR_MS } from "./kept-words.js";
import { emailFallbackOf, hasEmailToo } from "./notification-routing.js";
import { NotificationSender } from "./notification-sender.service.js";
import {
  NotificationRepository,
  type NewNotification,
  type NotificationRow,
} from "./notification.repository.js";
import { WhatsappDeliveryRepository } from "./whatsapp-delivery.repository.js";
import { whatsappReport, whatsappReportsOf, type WhatsappReport } from "./whatsapp-events.js";

/**
 * Applies one stored report of Meta's; keyed on the report, so one that comes again is never applied twice. Meta can be
 * quicker than the sending is to write its reference down: such a report is tried again until it is ten seconds old.
 */
export const whatsappDeliveryReportJob = defineJob(
  "notification.whatsapp_delivery_report",
  z.object({ webhookEventId: z.string().uuid() }),
  { attempts: 5, backoffMs: 2000, concurrency: 5 },
);

/** Once an hour, takes away the words that were kept for a report that never came. */
export const forgetSentWordsJob = defineJob("notification.forget_sent_words", z.object({}));
const FORGET_SENT_WORDS_CRON = "20 * * * *";

/** Older than this, a report on a message AMPM has no record of is not early: somebody else sent the message. */
const EARLY_FOR_MS = 10_000;

function parse(rawBody: Buffer): readonly WhatsappReport[] {
  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw errors.validation([{ message: "the webhook body is not JSON" }]);
  }
  const reports = whatsappReportsOf(json);
  if (!reports) throw errors.validation([{ message: "the webhook body is not a WhatsApp event" }]);
  return reports;
}

/**
 * Meta's delivery reports on WhatsApp messages (D-439), the way Resend's are taken in (`EmailDeliveryService`). The
 * controller has verified the signature; `ingest` stores each report once, under the message and what is said of it, and
 * the job applies it. A message that arrived moves on. One that Meta took and could not deliver fails, and the same notice
 * goes by email where there is an address (D-244), as when Meta refuses it at once. Nothing personal is stored or logged.
 */
@Injectable()
export class WhatsappDeliveryService implements OnApplicationBootstrap {
  constructor(
    private readonly webhookEvents: WebhookEventsRepository,
    private readonly delivery: WhatsappDeliveryRepository,
    private readonly notifications: NotificationRepository,
    private readonly sender: NotificationSender,
    private readonly words: KeptWords,
    private readonly jobs: JobQueue,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Pick<Env, "JOB_WORKER">,
  ) {}

  /**
   * After every module's start, and not with it: reports wait while the server is updated, and the first of them must find
   * whoever follows messages like it listening already, or a guest's email would go unnoticed.
   */
  async onApplicationBootstrap(): Promise<void> {
    this.jobs.register(
      whatsappDeliveryReportJob,
      ({ webhookEventId }) => this.apply(webhookEventId),
      ({ webhookEventId }) => this.webhookEvents.markFailed(webhookEventId, "every attempt failed"),
    );
    this.jobs.register(forgetSentWordsJob, () => this.forgetWords());
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(forgetSentWordsJob, FORGET_SENT_WORDS_CRON, {});
    }
  }

  async ingest(rawBody: Buffer): Promise<void> {
    for (const report of parse(rawBody)) await this.take(report);
  }

  /** The job: moves the message's row, sends the email if it has to, and records the report as processed. */
  async apply(webhookEventId: string, now: Date = new Date()): Promise<void> {
    const parsed = whatsappReport.safeParse(await this.webhookEvents.payloadOf(webhookEventId));
    if (!parsed.success) {
      await this.webhookEvents.markFailed(webhookEventId, "the stored event is not a report");
      return;
    }
    const { ref, status, at, code } = parsed.data;
    const row = await this.delivery.find(ref);
    if (!row) {
      if (now.getTime() - new Date(at).getTime() < EARLY_FOR_MS) {
        throw new Error("the report came before its message was written down");
      }
      await this.webhookEvents.markIgnored(webhookEventId);
      return;
    }
    if (status === "failed") await this.undelivered(row, code, now);
    else await this.delivery.arrived(row, new Date(at));
    await this.webhookEvents.markProcessed(webhookEventId);
  }

  /** The words of a message nobody reported on for a day go (D-044): a report on it would change only its status. */
  async forgetWords(now: Date = new Date()): Promise<void> {
    const messages = await this.delivery.forgetWords(new Date(now.getTime() - WORDS_KEPT_FOR_MS));
    if (messages > 0) this.logger.info("notification.sent_words_forgotten", { messages });
  }

  private async take(report: WhatsappReport): Promise<void> {
    const { ref, status } = report;
    const stored = await this.webhookEvents.store({
      provider: "whatsapp",
      eventId: `${ref}.${status}`,
      eventType: `message.${status}`,
      providerRef: ref,
      payload: report,
    });
    // As with Resend's: one that is still `received` is driven again, since its first enqueue may have failed.
    if (!stored.id || (stored.duplicate && stored.status !== "received")) return;
    await this.jobs.enqueue(
      whatsappDeliveryReportJob,
      { webhookEventId: stored.id },
      { idempotencyKey: `notification.whatsapp_delivery_report.${stored.id}` },
    );
  }

  private async undelivered(row: NotificationRow, code: number | null, now: Date): Promise<void> {
    const instead = row.status === "sent" ? await this.emailInstead(row, now) : null;
    const { hasMoved, email } = await this.delivery.failed(row, instead, now);
    if (!hasMoved) {
      // The try before this one may have stopped after it wrote the email down and before it queued it.
      const unsent = await this.delivery.unsentEmail(row);
      if (unsent) await this.sender.enqueue(unsent);
      return;
    }
    this.logger.warn("notification.whatsapp_undelivered", {
      templateKey: row.templateKey,
      code,
      fellBack: email !== null,
    });
    if (email) await this.sender.enqueue(email);
  }

  /** The same notice by email, or null when there is no address, or the words are gone. */
  private async emailInstead(row: NotificationRow, now: Date): Promise<NewNotification | null> {
    const words = this.words.open(row, now);
    if (!words || !(await hasEmailToo(row, this.notifications))) return null;
    return emailFallbackOf({ ...row, ...words });
  }
}

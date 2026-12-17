import { Injectable, type OnModuleInit } from "@nestjs/common";
import { errors } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { WebhookEventsRepository } from "../../../common/webhooks/webhook-events.repository.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { EmailDeliveryRepository } from "./email-delivery.repository.js";
import { outcomeOf, resendEvent, type ResendEvent, storedPayload } from "./resend-events.js";

/** Applies one stored Resend event; keyed on the event, so a redelivery never applies it twice. */
export const emailDeliveryReportJob = defineJob(
  "notification.email_delivery_report",
  z.object({ webhookEventId: z.string().uuid() }),
);

/** Parses a verified body; a body that is not a Resend email event is a validation error. */
function parse(rawBody: Buffer): ResendEvent {
  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw errors.validation([{ message: "the webhook body is not JSON" }]);
  }
  const parsed = resendEvent.safeParse(json);
  if (!parsed.success)
    throw errors.validation([{ message: "the webhook body is not a Resend email event" }]);
  return parsed.data;
}

/** The event's own time when it carries a valid one, otherwise now. */
function eventTime(event: ResendEvent): Date {
  const at = event.created_at ? new Date(event.created_at) : null;
  return at && !Number.isNaN(at.getTime()) ? at : new Date();
}

/**
 * Resend's delivery reports (W2 slice 2d, D-213). The controller has verified the signature; `ingest`
 * stores the event once under its `svix-id` (a redelivery is a no-op), marks an event AMPM does not act
 * on as ignored, and enqueues the job for the rest. The job puts a permanently bounced or complaining
 * address on the suppression list, which the send job checks before every email, and moves the email's
 * row to delivered or failed when the report's Message-ID finds it. Nothing personal is logged.
 */
@Injectable()
export class EmailDeliveryService implements OnModuleInit {
  constructor(
    private readonly webhookEvents: WebhookEventsRepository,
    private readonly delivery: EmailDeliveryRepository,
    private readonly jobs: JobQueue,
    private readonly logger: AppLogger,
  ) {}

  onModuleInit(): void {
    this.jobs.register(
      emailDeliveryReportJob,
      (payload) => this.apply(payload.webhookEventId),
      (payload) => this.webhookEvents.markFailed(payload.webhookEventId, "every attempt failed"),
    );
  }

  async ingest(rawBody: Buffer, svixId: string): Promise<void> {
    const event = parse(rawBody);
    const stored = await this.webhookEvents.store({
      provider: "resend",
      eventId: svixId,
      eventType: event.type,
      providerRef: event.data.email_id ?? null,
      payload: storedPayload(event),
    });
    // A duplicate already handled is a true redelivery; one still `received` is re-driven (the first
    // enqueue may have failed), and the job itself is idempotent.
    if (!stored.id || (stored.duplicate && stored.status !== "received")) return;
    if (outcomeOf(event).kind === "ignored") {
      await this.webhookEvents.markIgnored(stored.id);
      return;
    }
    await this.jobs.enqueue(
      emailDeliveryReportJob,
      { webhookEventId: stored.id },
      { idempotencyKey: `notification.email_delivery_report.${stored.id}` },
    );
  }

  /** The job: suppress the address if it must be, move the row, and record the event processed. */
  async apply(webhookEventId: string): Promise<void> {
    const parsed = resendEvent.safeParse(await this.webhookEvents.payloadOf(webhookEventId));
    if (!parsed.success) {
      await this.webhookEvents.markFailed(
        webhookEventId,
        "the stored event is not a Resend email event",
      );
      return;
    }
    const event = parsed.data;
    const outcome = outcomeOf(event);
    const reason =
      outcome.kind === "complained"
        ? "complained"
        : outcome.kind === "bounced" && outcome.permanent
          ? "bounced"
          : null;
    const added = reason ? await this.delivery.suppress(event.data.to, reason, webhookEventId) : 0;
    const change =
      outcome.kind === "delivered" ? "delivered" : outcome.kind === "complained" ? null : "failed";
    const moved =
      change && event.data.message_id
        ? await this.delivery.markByProviderRef(event.data.message_id, change, eventTime(event))
        : 0;
    this.logger.info("notification.delivery_report", {
      type: event.type,
      suppressed: added,
      moved,
    });
    await this.webhookEvents.markProcessed(webhookEventId);
  }
}

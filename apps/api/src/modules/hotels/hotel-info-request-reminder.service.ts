import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import {
  errors,
  type HotelInfoRequestLinkEmail,
  type HotelInfoRequestReminded,
  type HotelInfoRequestReminderReason,
} from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import type { Principal } from "../../policy/principal.types.js";
import {
  HotelInfoRequestJournal,
  staffActor,
  SYSTEM_ACTOR,
  type RequestActor,
} from "./hotel-info-request-journal.js";
import { emailHotelName, HotelInfoRequestMailer } from "./hotel-info-request-mailer.js";
import { HotelInfoRequestReader, NO_SUCH_REQUEST } from "./hotel-info-request-reader.js";
import {
  dueReminderReason,
  nextReminderAt,
  reminderDetail,
  remindRefusal,
} from "./hotel-info-request-reminder.rules.js";
import { HotelInfoRequestRefreshRepository } from "./hotel-info-request-refresh.repository.js";
import { HotelInfoRequestsRepository, type RequestRow } from "./hotel-info-requests.repository.js";

/** The daily reminder sweep (Slice 14, D-201), recorded on a `job_runs` row like every sweep. */
export const hotelFormReminderJob = defineJob("hotel_form.reminders", z.object({}));
/** Daily at 04:30 UTC, 10:00 in India: a reminder lands in office hours. */
export const HOTEL_FORM_REMINDER_CRON = "30 4 * * *";

/** One reminder to send: the request under its lock, why, and who sends it. */
interface Reminder {
  readonly request: RequestRow;
  readonly reason: HotelInfoRequestReminderReason;
  readonly actor: RequestActor;
  readonly at: Date;
}

/**
 * Reminders to the hotel (Slice 14, D-201; plan §10.1): staff's Remind on TW-99, and the daily job (no
 * code a week after the link was issued; three days before expiry). Each reads the request under its
 * row's lock, so two senders never both remind; queues the email to the recipient AMPM entered, which
 * never carries the link; and records `reminder_sent` only when the email was queued (staff's with a
 * `share` audit). The send gate drops a queued reminder if the hotel submits or the link is reissued
 * before it goes.
 */
@Injectable()
export class HotelInfoRequestReminderService implements OnModuleInit {
  constructor(
    private readonly repo: HotelInfoRequestsRepository,
    private readonly reminders: HotelInfoRequestRefreshRepository,
    private readonly journal: HotelInfoRequestJournal,
    private readonly mailer: HotelInfoRequestMailer,
    private readonly reader: HotelInfoRequestReader,
    private readonly jobs: JobQueue,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(hotelFormReminderJob, async () => {
      await this.runDue();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(hotelFormReminderJob, HOTEL_FORM_REMINDER_CRON, {});
    }
  }

  /**
   * `POST …/:id/remind`: the reminder now, refused (409) unless the hotel still has the form to fill in,
   * its link stands and no reminder went in the last day; a request without a recipient is a 400.
   */
  async remind(id: string, principal: Principal): Promise<HotelInfoRequestReminded> {
    const email = await this.repo.transaction(async (tx) => {
      const at = new Date();
      const request = await this.repo.lockById(id, tx);
      if (!request) throw errors.notFound(NO_SUCH_REQUEST);
      const refusal = remindRefusal(request, at);
      if (refusal) throw refusal;
      const next = nextReminderAt(await this.reminders.sent(id, tx), at);
      if (next) {
        const when = next.toISOString();
        throw errors.conflict(`A reminder went in the last day: the next may go after ${when}`);
      }
      return this.send({ request, reason: "manual", actor: staffActor(principal), at }, tx);
    });
    return { request: await this.reader.detail(id, principal), email };
  }

  /** The daily sweep: every due request reminded once; one failure does not stop the rest. */
  async runDue(now: Date = new Date()): Promise<number> {
    const name = hotelFormReminderJob.name;
    const run = await this.prisma.jobRun.create({
      data: { jobName: name, idempotencyKey: `${name}.${now.toISOString()}`, startedAt: now },
    });
    const due = await this.reminders.dueIds(now);
    let sent = 0;
    let failed = 0;
    for (const id of due) {
      try {
        if (await this.remindDue(id, now)) sent += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn("hotel_form.reminder_failed", { requestId: id, error: String(error) });
      }
    }
    await this.prisma.jobRun.update({
      where: { id: run.id },
      data: {
        status: failed > 0 ? "failed" : "succeeded",
        detailJson: { due: due.length, sent, failed },
        finishedAt: new Date(),
      },
    });
    if (sent > 0) this.logger.info("hotel_form.reminders_sent", { sent });
    return sent;
  }

  /** One due request, read again under its lock: reminded when a reason still holds. */
  private remindDue(id: string, at: Date): Promise<boolean> {
    return this.repo.transaction(async (tx) => {
      const request = await this.repo.lockById(id, tx);
      if (!request) return false;
      const sent = await this.reminders.sent(id, tx);
      const hasCode = await this.reminders.hasCodeRequest(id, tx);
      const reason = dueReminderReason(request, sent, hasCode, at);
      if (reason === null) return false;
      const outcome = await this.send({ request, reason, actor: SYSTEM_ACTOR, at }, tx);
      return outcome === "queued";
    });
  }

  /** Queues the email, then records the event (and staff's audit) only if it was queued. */
  private async send(
    reminder: Reminder,
    tx: Prisma.TransactionClient,
  ): Promise<HotelInfoRequestLinkEmail> {
    const { request, reason, actor, at } = reminder;
    const outcome = await this.mailer.sendReminder({
      requestId: request.id,
      isTest: request.isTest,
      recipientEmail: request.recipientEmail,
      reference: request.reference,
      hotelName: emailHotelName(request),
      sentAt: request.linkEmailedAt ?? request.linkIssuedAt,
      expiresAt: request.expiresAt,
      generation: request.tokenGeneration,
    });
    if (outcome !== "queued") return outcome;
    const detail = reminderDetail(request, reason);
    await this.journal.event(
      { requestId: request.id, eventType: "reminder_sent", actor, at, detail },
      tx,
    );
    if (actor.kind === "staff") {
      await this.journal.record(request.id, { action: "share", after: { reminder: reason } }, tx);
    }
    return outcome;
  }
}

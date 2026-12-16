import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { NotificationChannel } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import {
  HOTEL_TEAM_ALERT_ROLES,
  StaffAlertRecipients,
} from "../../admin/notification/staff-alert-recipients.js";
import { HotelFormDigestRepository, type DigestFigures } from "./hotel-form-digest.repository.js";

/** The hotel form's daily digest (Slice 14, D-201), recorded on a `job_runs` row like every sweep. */
export const hotelFormDigestJob = defineJob("hotel_form.digest", z.object({}));
/** Daily at 03:00 UTC, 08:30 in India: the digest is waiting when the Hotel team starts its day. */
export const HOTEL_FORM_DIGEST_CRON = "0 3 * * *";
/** The digest's template and preference key; outside the `hotel_form.` family, as every staff notice is. */
export const HOTEL_FORM_DIGEST_TEMPLATE = "system.hotel_form_digest";

const CHANNELS: readonly NotificationChannel[] = ["in_app", "email"];
/** Where the digest points: the requests' inbox in the staff app (TW-99). */
const REQUESTS_PATH = "/hotels-admin/requests";

/** What a run did: sent to this many, or skipped (already sent today, or a day with nothing in it). */
export type DigestOutcome =
  | { readonly kind: "sent"; readonly queued: number }
  | { readonly kind: "skipped"; readonly reason: "already_sent" | "quiet" | "no_recipients" };

/** Whether a day has anything to tell: an event, or a request waiting or about to expire. */
export function digestHasNews(figures: DigestFigures): boolean {
  return Object.values(figures).some((value) => value > 0);
}

/** The digest's template variables: every figure as text, and the link into the app. */
export function digestVariables(figures: DigestFigures, appUrl: string): Record<string, string> {
  const variables: Record<string, string> = { link: `${appUrl}${REQUESTS_PATH}` };
  for (const [key, value] of Object.entries(figures)) variables[key] = String(value);
  return variables;
}

/**
 * The hotel form's daily digest (Slice 14, D-201; plan §4.10): the last day's request events counted (new
 * requests, codes asked for, submits, changes asked, merges, reminders, corrections, withdrawals) and the
 * requests waiting for review, in review and about to expire, to the active Super Admin and Hotel team
 * staff in-app and by email. Test requests are left out. Figures only: no hotel's name, nothing a hotel
 * typed. A quiet day sends nothing; a day already sent (a retried run) is not sent twice. Registered on
 * boot, scheduled daily in the worker only, each run recorded on `job_runs`.
 */
@Injectable()
export class HotelFormDigestService implements OnModuleInit {
  constructor(
    private readonly digest: HotelFormDigestRepository,
    private readonly recipients: StaffAlertRecipients,
    private readonly notifications: NotificationService,
    private readonly jobs: JobQueue,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(hotelFormDigestJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(hotelFormDigestJob, HOTEL_FORM_DIGEST_CRON, {});
    }
  }

  /** Builds and sends the day's digest, once a day, and records the run. */
  async run(now: Date = new Date()): Promise<DigestOutcome> {
    const name = hotelFormDigestJob.name;
    const day = `${name}.${now.toISOString().slice(0, 10)}`;
    const done = await this.prisma.jobRun.count({
      where: { jobName: name, idempotencyKey: day, status: "succeeded" },
    });
    if (done > 0) return { kind: "skipped", reason: "already_sent" };
    const run = await this.prisma.jobRun.create({
      data: { jobName: name, idempotencyKey: day, startedAt: new Date() },
    });
    try {
      const outcome = await this.build(now);
      await this.prisma.jobRun.update({
        where: { id: run.id },
        data: { status: "succeeded", detailJson: outcome, finishedAt: new Date() },
      });
      return outcome;
    } catch (error) {
      const message = (error instanceof Error ? error.message : String(error)).slice(0, 1024);
      await this.prisma.jobRun.update({
        where: { id: run.id },
        data: { status: "failed", error: message, finishedAt: new Date() },
      });
      throw error;
    }
  }

  private async build(now: Date): Promise<DigestOutcome> {
    const figures = await this.digest.figures(now);
    if (!digestHasNews(figures)) return { kind: "skipped", reason: "quiet" };
    const recipients = await this.recipients.ids(HOTEL_TEAM_ALERT_ROLES);
    if (recipients.length === 0) return { kind: "skipped", reason: "no_recipients" };
    const variables = digestVariables(figures, this.env.WEB_APP_URL);
    let queued = 0;
    for (const recipientId of recipients) {
      for (const channel of CHANNELS) {
        queued += await this.queueOne(recipientId, channel, variables);
      }
    }
    return { kind: "sent", queued };
  }

  /** One notice; one that cannot go is logged without its recipient and does not stop the rest. */
  private async queueOne(
    recipientId: string,
    channel: NotificationChannel,
    variables: Readonly<Record<string, string>>,
  ): Promise<number> {
    try {
      const result = await this.notifications.queue({
        recipientType: "user",
        recipientId,
        channel,
        eventType: HOTEL_FORM_DIGEST_TEMPLATE,
        templateKey: HOTEL_FORM_DIGEST_TEMPLATE,
        variables,
      });
      return result.suppressed ? 0 : 1;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn("hotel_form.digest_not_queued", { channel, error: reason.slice(0, 200) });
      return 0;
    }
  }
}

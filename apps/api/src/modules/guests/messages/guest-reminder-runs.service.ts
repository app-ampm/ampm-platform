import { randomUUID } from "node:crypto";

import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { indiaDay, type GuestRemindersRequest, type HouseholdLanguage } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { requestContext, type RequestContext } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { InvitationsRepository } from "../../invitations/invitations.repository.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestBatchPlans } from "./guest-batch-plan.service.js";
import { GuestBatchesRepository } from "./guest-batches.repository.js";
import type { HomeRow } from "./guest-homes.repository.js";
import { GuestMessageClock } from "./guest-message-clock.js";
import { GuestMessageRoutes } from "./guest-message-routes.service.js";
import { GuestMessageRuns } from "./guest-message-runs.service.js";
import { needsSide } from "./guest-message-words.js";
import { GuestReminderDays } from "./guest-reminder-days.service.js";
import { GuestRemindersRepository } from "./guest-reminders.repository.js";
import { isAgreed } from "./guest-reminders.service.js";

type Tx = Prisma.TransactionClient;

/** The guests' reminders (AC-10.10), recorded on a `job_runs` row. */
export const guestRemindersJob = defineJob("guest_messages.reminders", z.object({}));
/** Daily at 03:32 UTC, 09:02 in India, when guests may be written to again. */
export const GUEST_REMINDERS_CRON = "32 3 * * *";

interface Outcome {
  readonly weddings: number;
  readonly homes: number;
  readonly failed: number;
}

/** One reminder and the homes it goes to. */
interface Group {
  readonly invitationId: string;
  readonly language: HouseholdLanguage | null;
  readonly homes: readonly HomeRow[];
}

/** Everybody gets the same one, or those who read Hindi one of their own. */
function groupsOf(chosen: GuestRemindersRequest, homes: readonly HomeRow[]): Group[] {
  const { invitationId, hindiInvitationId } = chosen;
  if (invitationId === null) return [];
  if (hindiInvitationId === null) return [{ invitationId, language: null, homes }];
  const reading = (language: HouseholdLanguage) =>
    homes.filter((home) => home.language === language);
  return [
    { invitationId, language: "en", homes: reading("en") },
    { invitationId: hindiInvitationId, language: "hi", homes: reading("hi") },
  ];
}

/**
 * Reminds the homes that have not answered, on the days `guests.reminders` sets, for the weddings whose RSVP team
 * switched it on (D-375). It only writes batches, as the team does, so everything that holds for those holds here: the
 * quiet hours, one message to a home, and none to a home that answers in between. A batch is written while the wedding
 * is held and counts as a reminder at once, so a second run on the same day finds nobody.
 */
@Injectable()
export class GuestReminderRuns implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly invitations: InvitationsRepository,
    private readonly plans: GuestBatchPlans,
    private readonly reminders: GuestRemindersRepository,
    private readonly days: GuestReminderDays,
    private readonly routes: GuestMessageRoutes,
    private readonly batches: GuestBatchesRepository,
    private readonly runs: GuestMessageRuns,
    private readonly audit: GuestAudit,
    private readonly clock: GuestMessageClock,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(guestRemindersJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(guestRemindersJob, GUEST_REMINDERS_CRON, {});
    }
  }

  /** Sets the day's reminders going and records the run. Late in the evening, or switched off, it does nothing. */
  async run(): Promise<Outcome> {
    if (!(await this.runs.isOpen())) return { weddings: 0, homes: 0, failed: 0 };
    const { name } = guestRemindersJob;
    const { id } = await this.prisma.jobRun.create({
      data: {
        jobName: name,
        idempotencyKey: `${name}.${this.clock.now().toISOString()}.${randomUUID()}`,
        startedAt: new Date(),
      },
    });
    const outcome = await this.remindAll();
    const status = outcome.failed > 0 ? "failed" : "succeeded";
    const data = { status, detailJson: { ...outcome }, finishedAt: new Date() } as const;
    await this.prisma.jobRun.update({ where: { id }, data });
    return outcome;
  }

  private async remindAll(): Promise<Outcome> {
    let weddings = 0;
    let homes = 0;
    let failed = 0;
    for (const projectId of await this.reminders.reminding()) {
      try {
        const reminded = await this.asAmpm(() => this.remind(projectId));
        homes += reminded;
        if (reminded > 0) weddings += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn("guest_messages.reminders_failed", { projectId, error: String(error) });
      }
    }
    return { weddings, homes, failed };
  }

  private asAmpm<T>(work: () => Promise<T>): Promise<T> {
    const principal = { type: "system", name: "guest-reminders" } as const;
    const context: RequestContext = { requestId: randomUUID(), ip: null, principal, access: null };
    return requestContext.run(context, work);
  }

  /** One wedding's; answers to how many homes. */
  private async remind(projectId: string): Promise<number> {
    const sent = await this.prisma.$transaction(async (tx) => {
      const { status, dateTo } = await this.records.lock(projectId, tx);
      if (status === "closed" || status === "on_hold") return [];
      const chosen = await this.reminders.find(projectId, tx);
      const today = indiaDay(this.clock.now());
      const asked = await this.days.of(projectId, { from: today, weddingEnds: dateTo, tx });
      const homes = asked.filter(({ on }) => on === today).map(({ home }) => home);
      if (homes.length === 0) return [];
      await this.plans.assertSendable("reminder", { projectId, weddingEnds: dateTo, tx });
      const batches = [];
      for (const group of groupsOf(chosen, homes)) {
        const batch = await this.write(projectId, group, chosen.othersRead, tx);
        if (batch) batches.push(batch);
      }
      return batches;
    });
    for (const { id } of sent) await this.runs.wake(id);
    return sent.reduce((total, { homes }) => total + homes, 0);
  }

  /** Writes one batch. None goes while the family does not stand by the words, nor to a home nobody said whose words it reads. */
  private async write(
    projectId: string,
    { invitationId, language, homes }: Group,
    othersRead: GuestRemindersRequest["othersRead"],
    tx: Tx,
  ): Promise<{ readonly id: string; readonly homes: number } | null> {
    const invitation = await this.invitations.find({ id: invitationId, projectId }, tx);
    const version = invitation?.versions.find(({ status }) => status === "approved");
    if (!invitation || !version || !isAgreed(invitation)) return null;
    const going = homes.filter(({ side }) => othersRead !== null || !needsSide(version, side));
    if (going.length === 0) return null;
    const channel = await this.routes.bestFor("reminder", invitation.channels, language ?? "en");
    const who = { side: null, language, unansweredOnly: true, othersRead } as const;
    const sendAt = this.clock.now();
    const id = await this.batches.create(
      {
        projectId,
        invitationId,
        invitationVersionId: version.id,
        channel,
        ...who,
        sendAt,
        askedBy: null,
        householdIds: going.map((home) => home.id),
      },
      tx,
    );
    const of = { entityType: "invitation_batch", entityId: id, projectId } as const;
    const after = { invitationId, channel, ...who, homes: going.length, bySchedule: true };
    await this.audit.record({ action: "create", ...of, after }, tx);
    return { id, homes: going.length };
  }
}

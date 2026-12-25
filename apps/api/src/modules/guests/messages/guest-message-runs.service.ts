import { randomUUID } from "node:crypto";

import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { isGuestListOn, isQuietTime, uuid, type GuestMessageReason } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { requestContext, type RequestContext } from "../../../common/request-context.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { GuestBatchesRepository } from "./guest-batches.repository.js";
import { GuestHandovers } from "./guest-handovers.service.js";
import { GuestMessageClock } from "./guest-message-clock.js";
import { GuestRecipientsRepository } from "./guest-recipients.repository.js";

/** Sends one batch, or with no batch named whatever is due. */
export const sendGuestMessagesJob = defineJob(
  "guest_messages.send",
  z.object({ batchId: uuid.optional() }),
);
/** Every minute; outside the hours in which guests are written to it does nothing. */
export const GUEST_MESSAGES_CRON = "* * * * *";

const MINUTE_MS = 60_000;
/** Longer than any run takes between holding a message and queueing it. */
const LOST_AFTER_MS = 10 * MINUTE_MS;
/** Longer than any queue: past it nobody knows what became of the message, and the team may send it again. */
const GIVEN_UP_AFTER_MS = 24 * 60 * MINUTE_MS;

const SENDER: Principal = { type: "system", name: "guest-messages" };

/**
 * Sends the messages whose time has come (D-372). The job may stop or run twice at any point: each message is held by
 * one run alone, and one that was held and never queued is found again.
 */
@Injectable()
export class GuestMessageRuns implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly config: ConfigService,
    private readonly batches: GuestBatchesRepository,
    private readonly recipients: GuestRecipientsRepository,
    private readonly handovers: GuestHandovers,
    private readonly clock: GuestMessageClock,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(sendGuestMessagesJob, ({ batchId }) => this.run(batchId));
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(sendGuestMessagesJob, GUEST_MESSAGES_CRON, {});
    }
  }

  /** Looks at one batch at once. A queue that cannot take it costs a minute: the next run finds the batch. */
  async wake(batchId: string): Promise<void> {
    try {
      await this.jobs.enqueue(sendGuestMessagesJob, { batchId });
    } catch {
      this.logger.warn("guest_messages.not_woken", { batchId });
    }
  }

  /** Hands over what is due. It stops as soon as guests are to be left alone, or AMPM switches the guest list off. */
  async run(batchId?: string): Promise<void> {
    if (!(await this.isOpen())) return;
    if (batchId === undefined) await this.recover();
    const due = await this.batches.due(this.clock.now());
    for (const id of batchId === undefined ? due : due.filter((each) => each === batchId)) {
      await this.send(id);
    }
  }

  /** Whether guests may be written to now. */
  async isOpen(): Promise<boolean> {
    if (isQuietTime(this.clock.now())) return false;
    return isGuestListOn(await this.config.getFresh("feature.flags"));
  }

  private async send(batchId: string): Promise<void> {
    const context: RequestContext = {
      requestId: randomUUID(),
      ip: null,
      principal: SENDER,
      access: null,
    };
    await requestContext.run(context, async () => {
      while (await this.isOpen()) {
        if ((await this.handovers.next(batchId)) === 0) return;
      }
    });
  }

  private async recover(): Promise<void> {
    const now = this.clock.now().getTime();
    const lost = await this.recipients.recoverLost(new Date(now - LOST_AFTER_MS));
    if (lost > 0) this.logger.warn("guest_messages.recovered", { messages: lost });
    const reason: GuestMessageReason = "gave_up";
    await this.recipients.move(
      { handedAt: { lt: new Date(now - GIVEN_UP_AFTER_MS) } },
      ["sending"],
      { status: "failed", reason },
    );
  }
}

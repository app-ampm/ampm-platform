import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { PUSH_TRANSPORT } from "./expo-push.transport.js";
import { PushDevicesRepository } from "./push-devices.repository.js";
import { DEVICE_GONE, type PushTransportNow } from "./push.adapter.js";

/** Reads what became of the pushes Expo accepted, every fifteen minutes in the worker. */
export const pushReceiptsJob = defineJob("notification.push_receipts", z.object({}));

const MINUTE_MS = 60_000;
/** Expo asks for this wait before a receipt is fetched, and keeps one for a day. */
const READY_AFTER_MS = 15 * MINUTE_MS;
const KEPT_FOR_MS = 24 * 60 * MINUTE_MS;
/** Expo's limit on one request. */
const BATCH = 1000;

/**
 * The push receipts (D-245). Expo takes a push long before Apple or Google does, so a phone whose app was
 * removed is mostly reported here, not when sending: it is forgotten. Any other code means the pushes of
 * everyone may be failing (a revoked key, a wrong sender), so it is logged as a warning. A push with no
 * receipt yet is asked about again until Expo would have dropped it. Safe to run twice.
 */
@Injectable()
export class PushReceiptsService implements OnModuleInit {
  constructor(
    private readonly devices: PushDevicesRepository,
    private readonly jobs: JobQueue,
    private readonly logger: AppLogger,
    @Inject(PUSH_TRANSPORT) private readonly transportNow: PushTransportNow,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(pushReceiptsJob, () => this.check());
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(pushReceiptsJob, "*/15 * * * *", {});
    }
  }

  async check(now: Date = new Date()): Promise<void> {
    const transport = this.transportNow();
    if (!transport) return;
    await this.devices.expire(new Date(now.getTime() - KEPT_FOR_MS));
    const sent = await this.devices.awaiting(new Date(now.getTime() - READY_AFTER_MS), BATCH);
    if (sent.length === 0) return;
    const receipts = await transport.receipts(sent.map((push) => push.ticketId));
    const gone = new Set<string>();
    const codes = new Map<string, number>();
    for (const { deviceId, ticketId } of sent) {
      const receipt = receipts.get(ticketId);
      if (!receipt || receipt.ok) continue;
      if (receipt.code === DEVICE_GONE) gone.add(deviceId);
      else codes.set(receipt.code, (codes.get(receipt.code) ?? 0) + 1);
    }
    await this.devices.forget([...gone]);
    await this.devices.settle([...receipts.keys()]);
    for (const [code, count] of codes) {
      this.logger.warn("notification.push_receipt_failed", { code, count });
    }
    this.logger.info("notification.push_receipts", { read: receipts.size, gone: gone.size });
  }
}

import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { recordedRun } from "../../../jobs/recorded-run.js";
import { SealAgain, type KeysStanding } from "./seal-again.js";
import { SealedRowsRepository } from "./sealed-rows.repository.js";

/** Moves what is sealed to the key in use; see KeyChangeService. */
export const sealAgainJob = defineJob("system.seal_again", z.object({}));

/** Every night at 02:15 UTC, before the other nightly work. */
export const SEAL_AGAIN_CRON = "15 2 * * *";

/**
 * Follows a change of the encryption key, once a night (D-480): what an older key sealed is sealed again with the one in
 * use, whoever forgot to run `node dist/seal-again.js`. A night without a change does nothing. A value that no key at hand
 * opens makes the run a failed one, so that it is seen: somebody can't sign in, or a provider's keys are lost to AMPM.
 */
@Injectable()
export class KeyChangeService implements OnModuleInit {
  private readonly work: SealAgain;

  constructor(
    private readonly jobs: JobQueue,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(SIGN_IN_KEYS) keys: SignInKeys,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.work = new SealAgain(new SealedRowsRepository(prisma), keys);
  }

  async onModuleInit(): Promise<void> {
    this.jobs.register(sealAgainJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) await this.jobs.scheduleRepeatable(sealAgainJob, SEAL_AGAIN_CRON, {});
  }

  async run(now: Date = new Date()): Promise<KeysStanding> {
    const standing = await recordedRun(this.prisma, sealAgainJob.name, now, async () => {
      const after = await this.work.run(now);
      if (after.unreadable === 0) return after;
      throw new Error(`${after.unreadable} sealed values can't be opened with the keys at hand`);
    });
    this.logger.info("system.sealed_again", { ...standing });
    return standing;
  }
}

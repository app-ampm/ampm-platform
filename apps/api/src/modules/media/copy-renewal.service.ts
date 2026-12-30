import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { recordedRun } from "../../jobs/recorded-run.js";
import { IMAGE_PROCESSOR, type ImageProcessor } from "../../storage/image.processor.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../../storage/storage.types.js";
import {
  everyCopyOf,
  makeCopies,
  oldCopiesOf,
  storeCopies,
  type CopyKeys,
} from "./photo-copies.js";

/** Makes the copies of photos that still have the old ones; see CopyRenewal. */
export const copyRenewalJob = defineJob("media.renew_copies", z.object({}));

/** Every night at 20:40 UTC, 02:10 in India, when nobody looks at photos. */
export const COPY_RENEWAL_CRON = "40 20 * * *";

/** The most photos of one night: one takes about a quarter of a second, and an upload waits for one at most. */
const MOST_A_NIGHT = 500;

interface Outcome extends Record<string, number> {
  readonly renewed: number;
  readonly failed: number;
}

/**
 * Gives the photos kept before D-469, whose copies are in the format they came in, today's copies. Once none is left it
 * finds nothing. Several rows may show one file (a design's next version begins with the pictures of the last), so it goes
 * by file. While it works on one, that file's rows are held as an upload holds them, so neither overwrites the other.
 */
@Injectable()
export class CopyRenewal implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
    @Inject(IMAGE_PROCESSOR) private readonly images: ImageProcessor,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(copyRenewalJob, async () => {
      await this.run();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(copyRenewalJob, COPY_RENEWAL_CRON, {});
    }
  }

  /** One night's photos. One that can't be made is left as it is, and tried again the next night. */
  run(now: Date = new Date()): Promise<Outcome> {
    return recordedRun(this.prisma, copyRenewalJob.name, now, async () => {
      const files = await this.prisma.mediaAsset.findMany({
        where: { webKey: { endsWith: ".web" }, scanStatus: "clean", deletedAt: null },
        distinct: ["storageKey"],
        orderBy: { storageKey: "asc" },
        take: MOST_A_NIGHT,
        select: { storageKey: true },
      });
      let renewed = 0;
      for (const { storageKey } of files) if (await this.renew(storageKey)) renewed += 1;
      return { renewed, failed: files.length - renewed };
    });
  }

  private async renew(storageKey: string): Promise<boolean> {
    // An hour is longer than any upload: what was held before that was left behind by a server that stopped.
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const held = await this.prisma.mediaAsset.updateMany({
      where: { storageKey, OR: [{ uploadStartedAt: null }, { uploadStartedAt: { lt: hourAgo } }] },
      data: { uploadStartedAt: new Date() },
    });
    if (held.count === 0) return false;
    let keys: CopyKeys | undefined;
    try {
      const copies = await makeCopies(this.images, await this.storage.getObject(storageKey));
      keys = await storeCopies(this.storage, storageKey, copies);
      return true;
    } catch (error) {
      this.logger.warn("media.copies_failed", { error: String(error).slice(0, 200) });
      return false;
    } finally {
      const shown = await this.prisma.mediaAsset.updateMany({
        where: { storageKey },
        data: { ...keys, uploadStartedAt: null },
      });
      // No row names the old copies any more, nor the new ones of a photo that was deleted meanwhile. One the store keeps
      // goes with the photo itself.
      const old = keys ? (shown.count > 0 ? oldCopiesOf : everyCopyOf)(storageKey) : [];
      await Promise.allSettled(old.map((key) => this.storage.deleteObject(key)));
    }
  }
}

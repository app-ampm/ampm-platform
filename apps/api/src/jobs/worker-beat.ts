import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Redis } from "ioredis";

/** What the worker does to say it is alive, how often, and how long each time holds in Redis. */
export interface BeatOptions {
  /** Where in Redis; the API's health check looks there. */
  readonly key: string;
  /** Touched at each beat: the worker's container is healthy while it is fresh (infra/compose, `worker`). */
  readonly file: string;
  readonly everyMs: number;
  readonly lastsSeconds: number;
}

/** It lasts six beats, so that an update, which starts the worker again, doesn't pass for a worker that died. */
const BEAT: BeatOptions = {
  key: "ampm:worker:beat",
  file: join(tmpdir(), "ampm-worker.beat"),
  everyMs: 20_000,
  lastsSeconds: 120,
};

/**
 * The worker's sign of life (D-454). It has no address anybody could ask, so it says itself that it takes jobs: in Redis,
 * where the API's health check reads it, and in a file beside it, for the health check of its own container. It says so
 * only while its queues run and Redis answers, so a worker that hangs, or that cannot reach Redis, falls silent in both.
 */
export class WorkerBeat {
  private readonly options: BeatOptions;
  private timer?: NodeJS.Timeout;
  private isBeating = false;

  constructor(
    private readonly redis: Redis,
    private readonly isAtWork: () => boolean,
    options: Partial<BeatOptions> = {},
  ) {
    this.options = { ...BEAT, ...options };
  }

  start(): void {
    void this.beat();
    this.timer = setInterval(() => void this.beat(), this.options.everyMs);
    this.timer.unref();
  }

  stop(): void {
    clearInterval(this.timer);
  }

  /** Whether any worker was heard lately; asked by the API, whose own process never beats. */
  async isHeard(): Promise<boolean> {
    return (await this.redis.exists(this.options.key)) === 1;
  }

  /** While Redis is away the one that waits for it is enough. */
  async beat(): Promise<void> {
    if (this.isBeating || !this.isAtWork()) return;
    this.isBeating = true;
    const { key, lastsSeconds, file } = this.options;
    try {
      const now = new Date().toISOString();
      await this.redis.set(key, now, "EX", lastsSeconds);
      await writeFile(file, now);
    } catch {
      // Not heard is what a beat that fails means; whoever listens says so.
    } finally {
      this.isBeating = false;
    }
  }
}

import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { ENV, type Env } from "../../env.js";
import { JobQueue } from "../../jobs/job-queue.js";
import { defineJob } from "../../jobs/job.types.js";
import { HotelSearchRepository, type RankedHotel } from "./hotel-search.repository.js";

/** Every ten minutes: rebuild the search view if any hotel, venue or destination changed since. */
export const hotelSearchRefreshJob = defineJob("hotels.search.refresh", z.object({}));
/** Daily, whatever changed: a safety net for a write that did not move `updated_at` (architecture §9). */
export const hotelSearchRebuildJob = defineJob("hotels.search.rebuild", z.object({}));

/**
 * Keeps the hotel search view current (W5 slice 5a, D-224). The worker rebuilds it when the catalogue
 * has changed (checked every ten minutes) and once a day regardless; a search also checks first, so a
 * hotel edited a moment ago is found at once, and in development and tests, which run no scheduler.
 * The check is three `max(updated_at)` reads; the rebuild, a few hundred hotels, takes milliseconds
 * and never blocks a reader. Searches in this process that find the view behind share one rebuild.
 */
@Injectable()
export class HotelSearchIndex implements OnModuleInit {
  private pending: Promise<void> | null = null;

  constructor(
    private readonly search: HotelSearchRepository,
    private readonly jobs: JobQueue,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(hotelSearchRefreshJob, () => this.ensureFresh());
    this.jobs.register(hotelSearchRebuildJob, () => this.search.refresh());
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(hotelSearchRefreshJob, "*/10 * * * *", {});
      await this.jobs.scheduleRepeatable(hotelSearchRebuildJob, "30 3 * * *", {});
    }
  }

  /** The hotels matching the text, best first, from a view no older than the catalogue. */
  async rank(text: string): Promise<RankedHotel[]> {
    await this.ensureFresh();
    return this.search.match(text);
  }

  /** Rebuilds the view if it is behind its sources; concurrent callers here wait on the one rebuild. */
  async ensureFresh(): Promise<void> {
    if (!(await this.search.isStale())) return;
    this.pending ??= this.search.refresh().finally(() => {
      this.pending = null;
    });
    await this.pending;
  }
}

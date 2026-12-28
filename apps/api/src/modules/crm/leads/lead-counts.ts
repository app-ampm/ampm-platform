import { Injectable } from "@nestjs/common";

import { LeadsRepository } from "./leads.repository.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The staff dashboard's leads card (TW-01, D-233): leads nobody has contacted yet, still at New or in a demo they opened by
 * themselves (D-442), and how many of them arrived in the last seven days. The card opens the leads, where they come first.
 */
@Injectable()
export class LeadCounts {
  constructor(private readonly leads: LeadsRepository) {}

  fresh(now: Date): Promise<{ new: number; newThisWeek: number }> {
    return this.leads.countNew(new Date(now.getTime() - WEEK_MS));
  }
}

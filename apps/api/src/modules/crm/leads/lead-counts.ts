import { Injectable } from "@nestjs/common";

import { LeadsRepository } from "./leads.repository.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The staff dashboard's leads card (TW-01, D-233): leads still at New (nobody has contacted them yet),
 * and how many of them arrived in the last seven days. The card opens the leads list at `status=new`.
 */
@Injectable()
export class LeadCounts {
  constructor(private readonly leads: LeadsRepository) {}

  fresh(now: Date): Promise<{ new: number; newThisWeek: number }> {
    return this.leads.countNew(new Date(now.getTime() - WEEK_MS));
  }
}

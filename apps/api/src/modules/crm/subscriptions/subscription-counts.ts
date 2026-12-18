import { Injectable } from "@nestjs/common";

import { ConfigService } from "../../admin/config/config.service.js";
import { SubscriptionReportRepository } from "./subscription-report.repository.js";

/**
 * The staff dashboard's subscription card (TW-01, D-233): subscriptions the expiry sweep moved to
 * `expiring` (inside `subscription.policy.expiryNoticeDays`), counted as the report's Expiring tab the
 * card opens: demo and deleted accounts left out.
 */
@Injectable()
export class SubscriptionCounts {
  constructor(
    private readonly report: SubscriptionReportRepository,
    private readonly config: ConfigService,
  ) {}

  async expiring(): Promise<{ expiring: number; noticeDays: number }> {
    const [count, policy] = await Promise.all([
      this.report.count("expiring"),
      this.config.get("subscription.policy"),
    ]);
    return { expiring: count, noticeDays: policy.expiryNoticeDays };
  }
}

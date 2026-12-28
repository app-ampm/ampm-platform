import { createHash } from "node:crypto";

import { Injectable } from "@nestjs/common";
import { DEMO_REQUEST_ERRORS, errors } from "@ampm/core";

import { AppLogger } from "../../../common/logger.service.js";
import { RateLimitStore } from "../../../common/rate-limit/rate-limit.store.js";

const HOUR_MS = 60 * 60 * 1000;

/** Codes per number and per email, as the sign-in has them (D-147), and counted apart from it. */
export const DEMO_CODE_LIMITS = {
  pauseMs: 30_000,
  perHour: 5,
  perDay: 10,
  /** Codes that go to a mobile, for everybody together: each one costs AMPM money, wherever in the world it goes. */
  mobilesPerDay: 300,
} as const;

/**
 * How often the website sends a code for the demo (D-442). The counts are this form's own, so nobody can use it to keep a
 * client's sign-in waiting. Where they can't be counted no code goes out.
 */
@Injectable()
export class DemoRequestLimits {
  constructor(
    private readonly store: RateLimitStore,
    private readonly logger: AppLogger,
  ) {}

  /** Refuses (429) when one of these addresses had a code too recently or too often. */
  async allow(addresses: readonly (string | null)[]): Promise<void> {
    const { pauseMs, perHour, perDay } = DEMO_CODE_LIMITS;
    for (const address of addresses.filter((one) => one !== null)) {
      const key = createHash("sha256").update(address).digest("hex");
      if ((await this.hits(`demo_code:pause:${key}`, pauseMs)) > 1) {
        throw errors.rateLimited(DEMO_REQUEST_ERRORS.tooSoon, pauseMs / 1000);
      }
      const hour = await this.hits(`demo_code:hour:${key}`, HOUR_MS);
      const day = await this.hits(`demo_code:day:${key}`, 24 * HOUR_MS);
      if (hour > perHour || day > perDay) throw errors.rateLimited(DEMO_REQUEST_ERRORS.tooMany);
    }
  }

  /** Whether one more code may go to a mobile today; past the day's number they go by email alone. */
  async allowMobile(): Promise<boolean> {
    const isWithin =
      (await this.hits("demo_code:mobiles:day", 24 * HOUR_MS)) <= DEMO_CODE_LIMITS.mobilesPerDay;
    if (!isWithin) this.logger.warn("crm.demo_code.mobile_limit_reached", {});
    return isWithin;
  }

  private async hits(key: string, windowMs: number): Promise<number> {
    try {
      return (await this.store.hit(key, windowMs)).count;
    } catch {
      this.logger.warn("crm.demo_code.limits_unavailable", {});
      throw errors.unavailable(DEMO_REQUEST_ERRORS.unavailable);
    }
  }
}

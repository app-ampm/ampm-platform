import { CODE_TEMPLATE } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { ONE_TIME_CODE_TTL_MS } from "../../../identity/one-time-code.js";
import { triesAt } from "../../../jobs/run-options.js";
import { HOTEL_FORM_CODE_TEMPLATE } from "../../hotels/hotel-form-email-gate.js";
import { isPastUse } from "./notification-age.js";
import { sendGuestNotificationJob, sendNotificationJob } from "./notification-sender.service.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = new Date("2026-12-31T06:00:00.000Z");
const isPast = (templateKey: string, age: number, channel: "email" | "sms" | "in_app" = "email") =>
  isPastUse({ templateKey, channel, createdAt: new Date(NOW.getTime() - age) }, NOW);

describe("How long a message is worth sending (D-452)", () => {
  it("is as long as the code in it holds", () => {
    for (const code of [CODE_TEMPLATE, HOTEL_FORM_CODE_TEMPLATE]) {
      expect(isPast(code, 5 * MINUTE - 1, "sms")).toBe(false);
      expect(isPast(code, 5 * MINUTE, "sms")).toBe(true);
    }
  });

  it("is as long as a link for a new password works, and a day for everything else", () => {
    expect(isPast("auth.password_reset", HOUR - 1)).toBe(false);
    expect(isPast("auth.password_reset", HOUR)).toBe(true);
    expect(isPast("staff.invite", 24 * HOUR - 1)).toBe(false);
    expect(isPast("staff.invite", 24 * HOUR)).toBe(true);
  });

  it("has no end for a notice in the app, which says itself when it was written", () => {
    expect(isPast("enquiry.updated", 30 * 24 * HOUR, "in_app")).toBe(false);
  });
});

describe("The tries of a message (D-452)", () => {
  it("are five, and go on past a mail server that is away for a minute", () => {
    for (const { policy } of [sendNotificationJob, sendGuestNotificationJob]) {
      const tries = triesAt(policy);
      expect(tries).toHaveLength(5);
      expect(tries.at(-1)).toBeGreaterThan(MINUTE);
    }
  });

  it("start again soon, and all come while a one-time code still holds", () => {
    const tries = triesAt(sendNotificationJob.policy);
    expect(tries[1]).toBeLessThanOrEqual(10_000);
    expect(tries.at(-1)).toBeLessThan(ONE_TIME_CODE_TTL_MS);
  });
});

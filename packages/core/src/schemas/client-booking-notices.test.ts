import { describe, expect, it } from "vitest";

import { bookingMilestoneType } from "./booking-milestones";
import { CLIENT_BOOKING_STEPS, consultancyClientNotices } from "./client-booking-notices";
import { CONFIG_REGISTRY } from "./config";

describe("when a client hears of visits and booking steps (D-265)", () => {
  it("starts at the day before a visit, three days before a step, and one notice an hour", () => {
    const baseline = {
      visitReminderDays: 1,
      stepReminderDays: 3,
      stepsTogetherMinutes: 60,
    };
    expect(consultancyClientNotices.parse({})).toEqual(baseline);
    expect(CONFIG_REGISTRY["consultancy.client_notices"].default).toEqual(baseline);
  });

  it("lets a reminder be turned off, and refuses a negative or endless one", () => {
    expect(consultancyClientNotices.safeParse({ visitReminderDays: 0 }).success).toBe(true);
    expect(consultancyClientNotices.safeParse({ visitReminderDays: -1 }).success).toBe(false);
    expect(consultancyClientNotices.safeParse({ stepReminderDays: 31 }).success).toBe(false);
    expect(consultancyClientNotices.safeParse({ stepsTogetherMinutes: 1.5 }).success).toBe(false);
  });

  it("reminds of what the client does, not of AMPM's steps or the hotel's", () => {
    const notTheirs = bookingMilestoneType.options.filter(
      (type) => !CLIENT_BOOKING_STEPS.includes(type),
    );
    expect(notTheirs).toEqual(["hold_placed", "contract_sent", "confirmed"]);
  });
});

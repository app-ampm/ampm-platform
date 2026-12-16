import { describe, expect, it } from "vitest";

import {
  dueReminderReason,
  nextReminderAt,
  reminderDetail,
  remindRefusal,
  type RemindableRequest,
  type SentReminder,
} from "./hotel-info-request-reminder.rules.js";

/*
 * When a request may be reminded (Slice 14, D-201): staff while the hotel has the form to fill in and the
 * link stands, once a day; the daily job three days before expiry (once per expiry) and a week after a
 * link nobody asked a code for (once per link).
 */

const DAY_MS = 86_400_000;
const NOW = new Date("2026-12-16T04:30:00.000Z");
const daysFromNow = (days: number): Date => new Date(NOW.getTime() + days * DAY_MS);

function request(overrides: Partial<RemindableRequest> = {}): RemindableRequest {
  return {
    status: "open",
    recipientEmail: "sales@hotel.example",
    expiresAt: daysFromNow(20),
    linkIssuedAt: daysFromNow(-10),
    tokenGeneration: 1,
    ...overrides,
  };
}

function sent(row: RemindableRequest, reason: string, daysAgo: number): SentReminder {
  return {
    occurredAt: daysFromNow(-daysAgo),
    detail: { ...reminderDetail(row, "manual"), reason },
  };
}

describe("remindRefusal", () => {
  it("lets staff remind an open or sent-back request with a recipient and a standing link", () => {
    expect(remindRefusal(request(), NOW)).toBeNull();
    expect(remindRefusal(request({ status: "changes_requested" }), NOW)).toBeNull();
  });

  it("refuses a request the hotel submitted, an expired link, and a request with no recipient", () => {
    expect(remindRefusal(request({ status: "submitted" }), NOW)?.code).toBe("conflict");
    expect(remindRefusal(request({ status: "merged" }), NOW)?.code).toBe("conflict");
    expect(remindRefusal(request({ expiresAt: daysFromNow(-1) }), NOW)?.code).toBe("conflict");
    expect(remindRefusal(request({ recipientEmail: null }), NOW)?.code).toBe("validation_failed");
  });
});

describe("nextReminderAt", () => {
  it("is null with no reminder or one over a day old, else a day after the latest", () => {
    const row = request();
    expect(nextReminderAt([], NOW)).toBeNull();
    expect(nextReminderAt([sent(row, "manual", 2)], NOW)).toBeNull();
    const recent = sent(row, "manual", 0.25);
    expect(nextReminderAt([recent], NOW)?.getTime()).toBe(recent.occurredAt.getTime() + DAY_MS);
  });
});

describe("dueReminderReason", () => {
  it("reminds a week after a link nobody asked a code for, once per link", () => {
    const row = request();
    expect(dueReminderReason(row, [], false, NOW)).toBe("no_code");
    expect(dueReminderReason(row, [], true, NOW)).toBeNull();
    expect(
      dueReminderReason(request({ linkIssuedAt: daysFromNow(-6) }), [], false, NOW),
    ).toBeNull();
    expect(dueReminderReason(row, [sent(row, "no_code", 3)], false, NOW)).toBeNull();
    const reissued = request({ tokenGeneration: 2 });
    expect(dueReminderReason(reissued, [sent(row, "no_code", 3)], false, NOW)).toBe("no_code");
  });

  it("reminds three days before expiry first, once per expiry date", () => {
    const row = request({ expiresAt: daysFromNow(2) });
    expect(dueReminderReason(row, [], false, NOW)).toBe("expiring_soon");
    expect(dueReminderReason(row, [], true, NOW)).toBe("expiring_soon");
    expect(dueReminderReason(row, [sent(row, "expiring_soon", 2)], true, NOW)).toBeNull();
    const extended = request({ expiresAt: daysFromNow(3) });
    expect(dueReminderReason(extended, [sent(row, "expiring_soon", 2)], true, NOW)).toBe(
      "expiring_soon",
    );
  });

  it("never reminds within a day of another reminder, or a request staff may not remind", () => {
    const row = request({ expiresAt: daysFromNow(2) });
    expect(dueReminderReason(row, [sent(row, "manual", 0.5)], false, NOW)).toBeNull();
    expect(dueReminderReason(request({ status: "in_review" }), [], false, NOW)).toBeNull();
    expect(dueReminderReason(request({ recipientEmail: null }), [], false, NOW)).toBeNull();
  });

  it("asks a code only of an open request: one sent back already had its contributors", () => {
    expect(dueReminderReason(request({ status: "changes_requested" }), [], false, NOW)).toBeNull();
  });
});

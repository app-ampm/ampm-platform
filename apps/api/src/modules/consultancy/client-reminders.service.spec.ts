import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import type { PrismaService } from "../../db/prisma.service.js";
import type { Env } from "../../env.js";
import type { JobQueue } from "../../jobs/job-queue.js";
import type { ConfigService } from "../admin/config/config.service.js";
import type { BookingMilestonesRepository } from "./booking-milestones.repository.js";
import type { BookingNotices } from "./booking-notices.js";
import { ClientRemindersService } from "./client-reminders.service.js";
import { reminderWindow } from "./client-reminders.window.js";
import type { SiteVisitsRepository } from "./site-visits.repository.js";

const NOW = new Date("2026-12-21T03:30:00.000Z");

function harness(days = { visitReminderDays: 1, stepReminderDays: 3 }) {
  const source = (id: string) => ({
    dueReminders: vi.fn(async (_window: unknown) => [{ id, enquiryId: `enq-of-${id}` }]),
    claimReminder: vi.fn(async (_id: string, _now: Date) => true),
  });
  const visits = source("visit");
  const steps = source("step");
  const toClient = vi.fn(async (_enquiryId: string, _key: string) => undefined);
  const update = vi.fn(async (_args: { data: { status: string } }) => ({}));
  const service = new ClientRemindersService(
    { register: vi.fn() } as unknown as JobQueue,
    visits as unknown as SiteVisitsRepository,
    steps as unknown as BookingMilestonesRepository,
    { toClient } as unknown as BookingNotices,
    { get: vi.fn(async () => days) } as unknown as ConfigService,
    { jobRun: { create: vi.fn(async () => ({ id: "run" })), update } } as unknown as PrismaService,
    { warn: vi.fn() } as unknown as AppLogger,
    { JOB_WORKER: false } as unknown as Env,
  );
  return { service, visits, steps, toClient, update };
}

describe("reminderWindow", () => {
  it("covers today and the days ahead by India's calendar", () => {
    expect(reminderWindow(1, NOW)).toEqual({
      from: new Date("2026-12-21"),
      before: new Date("2026-12-23"),
    });
    // 00:10 on the 22nd in India, still the 21st in London.
    expect(reminderWindow(3, new Date("2026-12-21T18:40:00.000Z"))).toEqual({
      from: new Date("2026-12-22"),
      before: new Date("2026-12-26"),
    });
  });

  it("is empty when the reminder is turned off", () => {
    expect(reminderWindow(0, NOW)).toBeNull();
  });
});

describe("ClientRemindersService (D-265)", () => {
  it("reminds of a visit tomorrow and a step due within three days, each opening its request", async () => {
    const { service, visits, steps, toClient } = harness();
    expect(await service.run(NOW)).toEqual({ visits: 1, steps: 1, failed: 0 });
    expect(visits.dueReminders).toHaveBeenCalledWith(reminderWindow(1, NOW));
    expect(steps.dueReminders).toHaveBeenCalledWith(reminderWindow(3, NOW));
    expect(toClient.mock.calls).toEqual([
      ["enq-of-visit", "visit.reminder"],
      ["enq-of-step", "booking.step_due_soon"],
    ]);
  });

  it("sends nothing another run has already claimed, or that is turned off", async () => {
    const claimed = harness();
    claimed.visits.claimReminder.mockResolvedValueOnce(false);
    expect(await claimed.service.run(NOW)).toEqual({ visits: 0, steps: 1, failed: 0 });
    const off = harness({ visitReminderDays: 0, stepReminderDays: 0 });
    expect(await off.service.run(NOW)).toEqual({ visits: 0, steps: 0, failed: 0 });
    expect(off.visits.dueReminders).not.toHaveBeenCalled();
  });

  it("goes on after one that fails, and records the run as failed", async () => {
    const { service, visits, update } = harness();
    visits.claimReminder.mockRejectedValueOnce(new Error("database away"));
    expect(await service.run(NOW)).toEqual({ visits: 0, steps: 1, failed: 1 });
    expect(update.mock.calls[0]?.[0].data.status).toBe("failed");
  });
});

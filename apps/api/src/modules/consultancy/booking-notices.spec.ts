import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import type { ConfigService } from "../admin/config/config.service.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import type { NotificationRepository } from "../admin/notification/notification.repository.js";
import type { NotificationService } from "../admin/notification/notification.service.js";
import { BookingNotices } from "./booking-notices.js";
import type { EnquiriesRepository } from "./enquiries.repository.js";

const NOW = new Date("2026-12-21T10:00:00.000Z");
const visitOn = (day: string) => ({ enquiryId: "enq-1", scheduledAt: new Date(day) });
const step = (milestoneType: "hold_placed" | "confirmed") => ({
  enquiryId: "enq-1",
  milestoneType,
});

function harness(told: readonly string[] = [], stepsTogetherMinutes = 60) {
  const queue = vi.fn(async (_n: { recipientId: string; templateKey: string }) => ({}));
  const toldSince = vi.fn(
    async (_ids: readonly string[], _key: string, _id: string, _since: Date) => new Set(told),
  );
  const warn = vi.fn();
  const enquiries = {
    findById: vi.fn(async () => ({ accountId: "acc-1" })),
    accountClientUserIds: vi.fn(async () => ["cr-1", "cr-2"]),
  };
  const notices = new BookingNotices(
    new NoticeSender(
      { queue } as unknown as NotificationService,
      { toldSince } as unknown as NotificationRepository,
      { warn } as unknown as AppLogger,
    ),
    enquiries as unknown as EnquiriesRepository,
    { get: vi.fn(async () => ({ stepsTogetherMinutes })) } as unknown as ConfigService,
  );
  const sent = () => queue.mock.calls.map(([n]) => [n.recipientId, n.templateKey]);
  return { notices, queue, toldSince, enquiries, warn, sent };
}

describe("BookingNotices (D-265)", () => {
  it("tells every client login of a change to a visit, opening the request", async () => {
    const { notices, queue, sent } = harness();
    await notices.visit(visitOn("2026-12-28"), "confirmed", NOW);
    expect(sent()).toEqual([
      ["cr-1", "visit.confirmed"],
      ["cr-2", "visit.confirmed"],
    ]);
    expect(queue.mock.calls[0]?.[0]).toMatchObject({
      channel: "in_app",
      entityType: "hotel_enquiry",
      entityId: "enq-1",
    });
  });

  it("tells of a visit today, and of none whose day is already over", async () => {
    const { notices, queue } = harness();
    await notices.visit(visitOn("2026-12-20"), "proposed", NOW);
    expect(queue).not.toHaveBeenCalled();
    await notices.visit(visitOn("2026-12-21"), "proposed", NOW);
    expect(queue).toHaveBeenCalledTimes(2);
  });

  it("makes one notice of steps recorded together: only a login not told in the last hour", async () => {
    const { notices, toldSince, sent } = harness(["cr-1"]);
    await notices.step(step("hold_placed"), "added", NOW);
    expect(toldSince).toHaveBeenCalledWith(
      ["cr-1", "cr-2"],
      "booking.step_added",
      "enq-1",
      new Date("2026-12-21T09:00:00.000Z"),
    );
    expect(sent()).toEqual([["cr-2", "booking.step_added"]]);
  });

  it("leaves the confirmed step to the booking's own confirmation", async () => {
    const { notices, queue } = harness();
    await notices.step(step("confirmed"), "added", NOW);
    await notices.step(step("confirmed"), "done", NOW);
    expect(queue).not.toHaveBeenCalled();
  });

  it("logs a failure instead of failing the change", async () => {
    const { notices, enquiries, warn } = harness();
    enquiries.findById.mockRejectedValueOnce(new Error("database away"));
    await expect(notices.visit(visitOn("2026-12-28"), "moved", NOW)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      "consultancy.booking.notice_failed",
      expect.objectContaining({ key: "visit.moved", entityId: "enq-1" }),
    );
  });
});

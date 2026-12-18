import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import { requestContext, type RequestContext } from "../../common/request-context.js";
import type { NotificationService } from "../admin/notification/notification.service.js";
import { NewDeviceNotices } from "./new-device-notice.service.js";
import type { DeviceSighting, UserDevicesRepository } from "./user-devices.repository.js";

const DEVICE = "d".repeat(43);
const NOW = new Date("2026-12-18T10:00:00Z");
const STAFF = { id: "u-1", name: "Sam Staff", userType: "staff" } as const;

function build(sighting: () => Promise<DeviceSighting>) {
  const sight = vi.fn(async (_userId: string, _hash: string) => sighting());
  const queue = vi.fn(async () => ({ id: "n-1" }));
  const warn = vi.fn();
  const notices = new NewDeviceNotices(
    { sight } as unknown as UserDevicesRepository,
    { queue } as unknown as NotificationService,
    { warn } as unknown as AppLogger,
  );
  return { notices, sight, queue, warn };
}

function inRequest<T>(fn: () => Promise<T>, extra: Partial<RequestContext> = {}): Promise<T> {
  const base = { requestId: "req-1", ip: null, principal: null, access: null };
  return requestContext.run(
    { ...base, deviceId: DEVICE, userAgent: "okhttp/4.12.0", ...extra },
    fn,
  );
}

describe("NewDeviceNotices (D-232)", () => {
  it("emails staff the password advice, naming the device and the time in India", async () => {
    const { notices, queue, sight } = build(async () => "new");
    await inRequest(() => notices.signedIn(STAFF, NOW));
    expect(sight.mock.calls[0]?.[1]).toMatch(/^[0-9a-f]{64}$/);
    expect(queue).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "email",
        templateKey: "auth.new_device",
        variables: expect.objectContaining({
          device: "the AMPM app on Android",
          when: "18 December 2026, 15:30 IST",
          advice: expect.stringContaining("reset your password"),
        }),
      }),
    );
  });

  it("stays quiet on a first or known device", async () => {
    for (const sighting of ["first", "known"] as const) {
      const { notices, queue } = build(async () => sighting);
      await inRequest(() => notices.signedIn(STAFF, NOW));
      expect(queue).not.toHaveBeenCalled();
    }
  });

  it("makes a device id for a sign-in that sent none, and keeps it for the answer", async () => {
    const { notices, sight } = build(async () => "first");
    const context: RequestContext = { requestId: "req-2", ip: null, principal: null, access: null };
    await requestContext.run(context, () => notices.signedIn(STAFF, NOW));
    expect(context.issuedDeviceId).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(sight).toHaveBeenCalledTimes(1);
  });

  it("logs a failure instead of refusing the sign-in", async () => {
    const { notices, warn } = build(async () => {
      throw new Error("database down");
    });
    await expect(inRequest(() => notices.signedIn(STAFF, NOW))).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith("auth.new_device_notice_failed", expect.any(Object));
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_REQUEST_ERRORS } from "@ampm/core";

import type { AppLogger } from "../../../common/logger.service.js";
import {
  MemoryRateLimitStore,
  type RateLimitHit,
} from "../../../common/rate-limit/rate-limit.store.js";
import { DEMO_CODE_LIMITS, DemoRequestLimits } from "./demo-request-limits.js";

const PHONE = "+447911123456";
const EMAIL = "ira@example.com";

class DownStore extends MemoryRateLimitStore {
  override async hit(): Promise<RateLimitHit> {
    throw new Error("redis down");
  }
}

function build(store = new MemoryRateLimitStore()) {
  const warn = vi.fn();
  return { limits: new DemoRequestLimits(store, { warn } as unknown as AppLogger), warn };
}

describe("DemoRequestLimits (D-442)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("pauses between two codes for an address, whichever other one comes with it", async () => {
    const { limits } = build();
    await limits.allow([PHONE, EMAIL]);
    await expect(limits.allow([null, EMAIL])).rejects.toThrow(DEMO_REQUEST_ERRORS.tooSoon);
    vi.advanceTimersByTime(31_000);
    await limits.allow([null, EMAIL]);
  });

  it("allows five an hour for an address", async () => {
    const { limits } = build();
    for (let i = 0; i < DEMO_CODE_LIMITS.perHour; i += 1) {
      await limits.allow([PHONE, null]);
      vi.advanceTimersByTime(31_000);
    }
    await expect(limits.allow([PHONE, null])).rejects.toThrow(DEMO_REQUEST_ERRORS.tooMany);
  });

  it("stops writing to mobiles past the day's number, for everybody together", async () => {
    const { limits, warn } = build();
    for (let i = 0; i < DEMO_CODE_LIMITS.mobilesPerDay; i += 1) await limits.allowMobile();
    expect(await limits.allowMobile()).toBe(false);
    expect(warn).toHaveBeenCalledWith("crm.demo_code.mobile_limit_reached", {});
  });

  it("lets nothing through that it can't count, and names no address", async () => {
    const { limits, warn } = build(new DownStore());
    await expect(limits.allow([PHONE, EMAIL])).rejects.toThrow(DEMO_REQUEST_ERRORS.unavailable);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(PHONE);
  });
});

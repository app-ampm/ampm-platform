import { vi } from "vitest";

import type { HotelDemoSetService } from "../hotel-demo-set.service.js";

/** The demo set's checks for a unit spec: an empty demo that every write fits (the e2e spec checks them). */
export function demoSetStub(): HotelDemoSetService {
  const stub = {
    snapshot: vi.fn(async () => []),
    assertGrowthFits: vi.fn(async () => undefined),
  };
  return stub as unknown as HotelDemoSetService;
}

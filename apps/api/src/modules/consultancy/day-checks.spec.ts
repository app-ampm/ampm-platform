import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  assertOfferStands,
  assertStayAhead,
  assertValidUntilAhead,
  hasOfferEnded,
} from "./day-checks.js";

/** Half past midnight on the 22nd in India, while the server's UTC clock still says the 21st. */
const INDIA_22_DEC = new Date("2026-12-21T19:00:00.000Z");

describe("the days a request and an offer may carry (D-264)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: INDIA_22_DEC, toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("takes a stay that begins today in India, and refuses yesterday's at the caller's field", () => {
    expect(() => assertStayAhead("2026-12-22", "dateFrom")).not.toThrow();
    expect(() => assertStayAhead("2026-12-21", "enquiry.dateFrom")).toThrow(
      expect.objectContaining({
        code: "validation_failed",
        details: [{ path: "enquiry.dateFrom", message: expect.stringContaining("passed") }],
      }),
    );
  });

  it("takes an offer good for today, or with no last day, and refuses yesterday", () => {
    for (const fine of ["2026-12-22", null, undefined]) {
      expect(() => assertValidUntilAhead(fine)).not.toThrow();
    }
    expect(() => assertValidUntilAhead("2026-12-21")).toThrow(
      expect.objectContaining({ code: "validation_failed" }),
    );
  });

  it("ends an offer once its last day is over in India, and never one without a last day", () => {
    expect(hasOfferEnded(new Date("2026-12-21T00:00:00.000Z"))).toBe(true);
    expect(hasOfferEnded(new Date("2026-12-22T00:00:00.000Z"))).toBe(false);
    expect(hasOfferEnded(null)).toBe(false);
  });

  it("lets a draft out only while its last day, a calendar day kept at midnight UTC, stands", () => {
    expect(() => assertOfferStands(null)).not.toThrow();
    expect(() => assertOfferStands(new Date("2026-12-22T00:00:00.000Z"))).not.toThrow();
    expect(() => assertOfferStands(new Date("2026-12-21T00:00:00.000Z"))).toThrow(
      expect.objectContaining({ code: "conflict" }),
    );
  });
});

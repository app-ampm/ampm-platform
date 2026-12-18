import { describe, expect, it } from "vitest";

import { RazorpayPaymentAdapter } from "./payment.adapter.js";
import { parseRazorpayRecon, reportDateOf, settlementDaysBefore } from "./settlement-report.js";

const PAYMENT_LINE = {
  entity_id: "pay_A1",
  type: "payment",
  amount: 499900,
  fee: 11798,
  tax: 1800,
  currency: "INR",
  settled_at: 1766034000,
  settlement_id: "setl_1",
  order_id: "order_1",
  method: "upi",
};

function silentLogger() {
  return { warn: () => undefined };
}

describe("settlement report (D-239)", () => {
  it("reads Razorpay's lines, keeping unknown types as other", () => {
    const rows = parseRazorpayRecon({
      entity: "collection",
      items: [PAYMENT_LINE, { entity_id: "x_1", type: "chargeback", amount: 100, order_id: null }],
    });
    expect(rows[0]).toMatchObject({
      entityId: "pay_A1",
      lineType: "payment",
      orderId: "order_1",
      amountMinor: 499900,
      feeMinor: 11798,
      settledAt: new Date(1766034000 * 1000),
    });
    expect(rows[1]).toMatchObject({
      lineType: "other",
      feeMinor: null,
      settledAt: null,
      currency: "INR",
    });
  });

  it("asks for the India calendar days before today", () => {
    // 20:00 UTC on 17 December is 01:30 on 18 December in India.
    const days = settlementDaysBefore(new Date("2026-12-17T20:00:00Z"), 2);
    expect(days).toEqual([
      { year: 2026, month: 12, day: 17 },
      { year: 2026, month: 12, day: 16 },
    ]);
    expect(reportDateOf(days[0]!).toISOString()).toBe("2026-12-17T00:00:00.000Z");
  });

  it("pages through a day's report with the key pair", async () => {
    const urls: string[] = [];
    const headers: string[] = [];
    const fullPage = Array.from({ length: 100 }, (_, i) => ({
      ...PAYMENT_LINE,
      entity_id: `pay_${i}`,
    }));
    const pages = [fullPage, [PAYMENT_LINE]];
    const fake: typeof fetch = (input, init) => {
      urls.push(String(input));
      headers.push(String(new Headers(init?.headers).get("authorization")));
      return Promise.resolve(Response.json({ items: pages[urls.length - 1] ?? [] }));
    };
    const adapter = new RazorpayPaymentAdapter(
      "rzp_test_key",
      "secret",
      "whsec",
      silentLogger(),
      fake,
    );
    const rows = await adapter.settlementLines({ year: 2026, month: 12, day: 17 });
    expect(rows).toHaveLength(101);
    expect(urls[0]).toBe(
      "https://api.razorpay.com/v1/settlements/recon/combined?year=2026&month=12&day=17&count=100&skip=0",
    );
    expect(urls[1]).toContain("skip=100");
    expect(headers[0]).toBe(`Basic ${Buffer.from("rzp_test_key:secret").toString("base64")}`);
  });

  it("fails the day when the gateway refuses", async () => {
    const fake: typeof fetch = () => Promise.resolve(new Response("no", { status: 401 }));
    const adapter = new RazorpayPaymentAdapter(
      "rzp_test_key",
      "secret",
      "whsec",
      silentLogger(),
      fake,
    );
    await expect(adapter.settlementLines({ year: 2026, month: 12, day: 17 })).rejects.toThrow(
      "settlement report failed",
    );
  });
});

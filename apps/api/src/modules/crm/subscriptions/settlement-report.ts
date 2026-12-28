import type { SettlementLineType } from "@ampm/core";
import { z } from "zod";

/*
 * The payment gateway's settlement report (TW-80, D-239): what one day's report holds, the India
 * calendar days a run asks for, and the Razorpay settlement reconciliation call ("recon combined"),
 * read with `fetch` and no SDK, like the rest of the adapter (api.md).
 */

/** One calendar day of settlement reports, in India time (Razorpay files reports by IST day). */
export interface SettlementDay {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** One line of a settlement report, amounts in paise as the gateway sends them. */
export interface GatewaySettlementRow {
  readonly entityId: string;
  readonly lineType: SettlementLineType;
  readonly orderId: string | null;
  readonly settlementId: string | null;
  readonly amountMinor: number;
  readonly feeMinor: number | null;
  readonly taxMinor: number | null;
  readonly currency: string;
  readonly settledAt: Date | null;
}

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The `count` India calendar days before `now`'s IST day, newest first (yesterday, the day before…).
 *
 * @example settlementDaysBefore(new Date("2026-12-18T03:00:00Z"), 2); // 17 and 16 December
 */
export function settlementDaysBefore(now: Date, count: number): SettlementDay[] {
  const istToday = new Date(now.getTime() + IST_OFFSET_MS);
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(istToday.getTime() - (index + 1) * DAY_MS);
    return { year: day.getUTCFullYear(), month: day.getUTCMonth() + 1, day: day.getUTCDate() };
  });
}

/** The day as a date-only value, for `gateway_settlement_lines.report_date`. */
export function reportDateOf(day: SettlementDay): Date {
  return new Date(Date.UTC(day.year, day.month - 1, day.day));
}

const LINE_TYPES: readonly SettlementLineType[] = ["payment", "refund", "transfer", "adjustment"];

// The slice of a Razorpay recon item we read; every other field is ignored.
const reconItem = z.object({
  entity_id: z.string().min(1),
  type: z.string(),
  amount: z.number().int(),
  fee: z.number().int().nullish(),
  tax: z.number().int().nullish(),
  currency: z.string().min(1).default("INR"),
  settled_at: z.number().int().nullish(),
  settlement_id: z.string().nullish(),
  order_id: z.string().nullish(),
});
const reconPage = z.object({ items: z.array(reconItem) });

function lineTypeOf(type: string): SettlementLineType {
  return LINE_TYPES.find((known) => known === type) ?? "other";
}

/** Parse one page of Razorpay's settlement reconciliation response. */
export function parseRazorpayRecon(json: unknown): GatewaySettlementRow[] {
  return reconPage.parse(json).items.map((item) => ({
    entityId: item.entity_id,
    lineType: lineTypeOf(item.type),
    orderId: item.order_id ?? null,
    settlementId: item.settlement_id ?? null,
    amountMinor: item.amount,
    feeMinor: item.fee ?? null,
    taxMinor: item.tax ?? null,
    currency: item.currency,
    settledAt: item.settled_at ? new Date(item.settled_at * 1000) : null,
  }));
}

/** How long Razorpay may take over one page of it; a job waits for this one. */
const PAGE_TIMEOUT_MS = 30_000;
const PAGE_SIZE = 100;
const MAX_PAGES = 100;

/**
 * Every line of one day's Razorpay settlement report, a page of 100 at a time
 * (`GET /v1/settlements/recon/combined`). Throws on any failed call, so the run counts the day as
 * failed and asks again tomorrow.
 */
export async function fetchRazorpayRecon(
  fetchImpl: typeof fetch,
  authorization: string,
  day: SettlementDay,
): Promise<GatewaySettlementRow[]> {
  const rows: GatewaySettlementRow[] = [];
  for (let pageIndex = 0; pageIndex < MAX_PAGES; pageIndex += 1) {
    const query = new URLSearchParams({
      year: String(day.year),
      month: String(day.month),
      day: String(day.day),
      count: String(PAGE_SIZE),
      skip: String(pageIndex * PAGE_SIZE),
    });
    const response = await fetchImpl(
      `https://api.razorpay.com/v1/settlements/recon/combined?${query.toString()}`,
      { headers: { authorization }, signal: AbortSignal.timeout(PAGE_TIMEOUT_MS) },
    );
    if (!response.ok) throw new Error(`status ${response.status}`);
    const page = parseRazorpayRecon(await response.json());
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

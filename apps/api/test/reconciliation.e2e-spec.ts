import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import {
  PAYMENT_ADAPTER,
  StubPaymentAdapter,
} from "../src/modules/crm/subscriptions/payment.adapter.js";
import {
  settlementDaysBefore,
  type GatewaySettlementRow,
  type SettlementDay,
} from "../src/modules/crm/subscriptions/settlement-report.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

const TAG = "E2E Recon";
const ORDER = "e2e_recon_order";
const DAY_MS = 24 * 60 * 60 * 1000;

const keyOf = (day: SettlementDay) => `${day.year}-${day.month}-${day.day}`;

/** The stub gateway with a settlement report the test writes, and a day it cannot answer. */
class ReportingGateway extends StubPaymentAdapter {
  readonly reports = new Map<string, GatewaySettlementRow[]>();
  failing: string | null = null;

  override settlementLines(day: SettlementDay): Promise<readonly GatewaySettlementRow[]> {
    if (keyOf(day) === this.failing) return Promise.reject(new Error("gateway down"));
    return Promise.resolve(this.reports.get(keyOf(day)) ?? []);
  }
}

function line(
  entityId: string,
  orderId: string | null,
  amountMinor: number,
  lineType = "payment" as const,
) {
  return {
    entityId,
    lineType,
    orderId,
    settlementId: "setl_e2e",
    amountMinor,
    feeMinor: 11800,
    taxMinor: 1800,
    currency: "INR",
    settledAt: new Date(),
  } satisfies GatewaySettlementRow;
}

interface ItemBody {
  readonly id: string;
  readonly kind: string;
  readonly status: string;
  readonly line: {
    entityId: string;
    amount: { minor: number };
    fee: { minor: number } | null;
  } | null;
  readonly payment: { id: string; accountName: string; amount: { minor: number } } | null;
  readonly resolvedByName: string | null;
}

/**
 * TW-80 reconciliation (W7 slice 7e-1, D-239): a run stores each settlement line once, matches it to
 * the gateway payment for its order, and files what disagrees: a line AMPM has no payment for, a line
 * that differs, a captured payment not settled in time. A later settlement clears the last; Finance
 * resolves the rest with a note. Finance and the Super Admin only.
 */
describe("Payment reconciliation (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let sa: string;
  let fa: string;
  let sm: string;
  const gateway = new ReportingGateway();
  const startedAt = new Date();
  const [yesterday, twoDaysAgo] = settlementDaysBefore(startedAt, 2);
  const payments: Record<string, string> = {};
  let accountId = "";

  const api = () => request(app.getHttpServer());
  const run = (bearer: string) =>
    api().post("/crm/reconciliation/run").set("Authorization", bearer);
  const items = (query: Record<string, string>) =>
    api()
      .get("/crm/reconciliation/items")
      .query({ limit: "100", ...query })
      .set("Authorization", sa);

  async function removeFixtures(): Promise<void> {
    await prisma.reconciliationItem.deleteMany({ where: { detectedAt: { gte: startedAt } } });
    await prisma.gatewaySettlementLine.deleteMany({ where: { createdAt: { gte: startedAt } } });
    const accounts = await prisma.clientAccount.findMany({
      where: { name: TAG },
      select: { id: true },
    });
    const ids = accounts.map((row) => row.id);
    await prisma.payment.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: ids } } });
    await removeAuditEvents(prisma, {
      where: {
        entityType: { in: ["reconciliation_item", "reconciliation_run"] },
        occurredAt: { gte: startedAt },
      },
    });
  }

  async function payment(key: string, daysAgo: number): Promise<void> {
    const row = await prisma.payment.create({
      data: {
        accountId,
        direction: "inbound",
        counterpartyType: "client",
        purpose: "subscription",
        amount: "4999.00",
        method: "gateway",
        provider: "stub",
        providerRef: `${ORDER}_${key}`,
        status: "succeeded",
        paidAt: new Date(startedAt.getTime() - daysAgo * DAY_MS),
      },
      select: { id: true },
    });
    payments[key] = row.id;
  }

  beforeAll(async () => {
    let mint: (subject: string) => Promise<string>;
    ({ app, mint } = await startApi((builder) =>
      builder.overrideProvider(PAYMENT_ADAPTER).useValue(gateway),
    ));
    prisma = app.get(PrismaService);
    sa = `Bearer ${await mint("local:admin")}`;
    fa = `Bearer ${await mint("local:fa")}`;
    sm = `Bearer ${await mint("local:sm")}`;
    await removeFixtures();
    accountId = (
      await prisma.clientAccount.create({
        data: { name: TAG, status: "active" },
        select: { id: true },
      })
    ).id;
    await payment("settled", 2);
    await payment("short", 2);
    await payment("late", 6);
    await payment("ancient", 40);
    gateway.reports.set(keyOf(yesterday!), [
      line("pay_e2e_recon_1", `${ORDER}_settled`, 499900),
      line("pay_e2e_recon_2", `${ORDER}_short`, 450000),
      line("pay_e2e_recon_x", `${ORDER}_unknown`, 100000),
      line("rfnd_e2e_recon_1", null, 50000, "refund" as never),
    ]);
    gateway.failing = keyOf(twoDaysAgo!);
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("stores the report once and files what does not agree", async () => {
    const first = await run(sa);
    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({ days: 7, failedDays: 1, newLines: 4 });
    const again = await run(fa);
    expect(again.body.data).toMatchObject({ newLines: 0, newItems: 0 });
    const lines = await prisma.gatewaySettlementLine.findMany({
      where: { entityId: { startsWith: "pay_e2e_recon_" } },
    });
    expect(lines.find((row) => row.entityId === "pay_e2e_recon_1")?.paymentId).toBe(
      payments["settled"],
    );
  });

  it("lists each finding with its line and payment", async () => {
    const open: ItemBody[] = (await items({})).body.data.items;
    const about = (paymentId: string | undefined) =>
      open.filter((item) => item.payment?.id === paymentId);
    expect(about(payments["settled"])).toEqual([]);
    expect(about(payments["short"])).toMatchObject([
      {
        kind: "differs",
        line: { amount: { minor: 450000 }, fee: { minor: 11800 } },
        payment: { amount: { minor: 499900 }, accountName: TAG },
      },
    ]);
    expect(about(payments["late"])).toMatchObject([{ kind: "not_settled", line: null }]);
    expect(about(payments["ancient"])).toEqual([]);
    const strangers = open.filter(
      (item) => item.kind === "not_in_ampm" && item.line?.entityId.includes("e2e_recon"),
    );
    expect(strangers.map((item) => item.line?.entityId).sort()).toEqual([
      "pay_e2e_recon_x",
      "rfnd_e2e_recon_1",
    ]);
    const summary = await api().get("/crm/reconciliation").set("Authorization", sa);
    expect(summary.body.data.open.differs).toBeGreaterThanOrEqual(1);
    expect(summary.body.data.latestReportDate).toBe(
      `${yesterday!.year}-${String(yesterday!.month).padStart(2, "0")}-${String(yesterday!.day).padStart(2, "0")}`,
    );
  });

  it("clears a not-settled payment once a later report settles it", async () => {
    gateway.reports.get(keyOf(yesterday!))?.push(line("pay_e2e_recon_3", `${ORDER}_late`, 499900));
    const result = await run(sa);
    expect(result.body.data).toMatchObject({ newLines: 1, cleared: 1 });
    const cleared: ItemBody[] = (await items({ status: "cleared" })).body.data.items;
    expect(cleared.find((item) => item.payment?.id === payments["late"])).toMatchObject({
      kind: "not_settled",
    });
  });

  it("resolves an item once with a note, audited", async () => {
    const open: ItemBody[] = (await items({ kind: "differs" })).body.data.items;
    const item = open.find((entry) => entry.payment?.id === payments["short"]);
    const path = `/crm/reconciliation/items/${item?.id ?? ""}/resolve`;
    expect((await api().post(path).set("Authorization", fa).send({ note: "ok" })).status).toBe(400);
    const resolved = await api()
      .post(path)
      .set("Authorization", fa)
      .send({ note: "Discount agreed by Sales" });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data).toMatchObject({
      status: "resolved",
      resolvedByName: expect.any(String),
    });
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "reconciliation_item", entityId: item?.id },
    });
    expect(audit?.afterJson).toMatchObject({
      status: "resolved",
      note: "Discount agreed by Sales",
    });
    expect(
      (await api().post(path).set("Authorization", fa).send({ note: "Again please" })).status,
    ).toBe(409);
    const missing = `/crm/reconciliation/items/0193a8b0-0000-7000-8000-00000000dead/resolve`;
    expect(
      (await api().post(missing).set("Authorization", fa).send({ note: "Nothing here" })).status,
    ).toBe(404);
  });

  it("keeps reconciliation to Finance and the Super Admin", async () => {
    expect([403, 404]).toContain(
      (await api().get("/crm/reconciliation").set("Authorization", sm)).status,
    );
    expect([403, 404]).toContain((await run(sm)).status);
  });
});

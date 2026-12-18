import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { ReconciliationRunResult } from "@ampm/core";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { PAYMENT_ADAPTER, type PaymentAdapter } from "../subscriptions/payment.adapter.js";
import {
  reportDateOf,
  settlementDaysBefore,
  type GatewaySettlementRow,
  type SettlementDay,
} from "../subscriptions/settlement-report.js";
import { ReconciliationRepository, type Finding } from "./reconciliation.repository.js";
import { judgeLine } from "./reconciliation.rules.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The daily settlement reconciliation (TW-80, D-239). */
export const paymentReconcileJob = defineJob("crm.payment.reconcile", z.object({}));

interface DayOutcome {
  readonly newLines: number;
  readonly newItems: number;
  readonly cleared: number;
}

/**
 * Fetches the gateway's settlement report for the last `lookbackDays` India days, stores each line once,
 * and files what does not agree; then files captured payments the gateway has not settled after
 * `notSettledAfterDays`. Daily in the worker, and on demand by Finance. Re-running files nothing twice,
 * and a day the gateway cannot answer is counted and asked again the next day. Nothing here changes a
 * payment.
 */
@Injectable()
export class ReconciliationRunService implements OnModuleInit {
  constructor(
    private readonly repo: ReconciliationRepository,
    private readonly config: ConfigService,
    private readonly jobs: JobQueue,
    private readonly logger: AppLogger,
    @Inject(PAYMENT_ADAPTER) private readonly adapter: PaymentAdapter,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(paymentReconcileJob, async () => {
      await this.run();
    });
    // 05:45 UTC is 11:15 in India, after the gateway files the previous day's settlements.
    if (this.env.JOB_WORKER)
      await this.jobs.scheduleRepeatable(paymentReconcileJob, "45 5 * * *", {});
  }

  async run(now: Date = new Date()): Promise<ReconciliationRunResult> {
    const policy = await this.config.get("finance.reconciliation");
    const days = settlementDaysBefore(now, policy.lookbackDays);
    const result = { days: days.length, failedDays: 0, newLines: 0, newItems: 0, cleared: 0 };
    for (const day of days) {
      const rows = await this.fetchDay(day);
      if (rows === null) {
        result.failedDays += 1;
        continue;
      }
      const outcome = await this.reconcileDay(day, rows, now);
      result.newLines += outcome.newLines;
      result.newItems += outcome.newItems;
      result.cleared += outcome.cleared;
    }
    result.newItems += await this.fileNotSettled(
      now,
      policy.notSettledAfterDays,
      policy.lookbackDays,
    );
    this.logger.info("crm.payment.reconciled", { ...result });
    return result;
  }

  private async fetchDay(day: SettlementDay): Promise<readonly GatewaySettlementRow[] | null> {
    try {
      return await this.adapter.settlementLines(day);
    } catch {
      return null;
    }
  }

  private async reconcileDay(
    day: SettlementDay,
    rows: readonly GatewaySettlementRow[],
    now: Date,
  ): Promise<DayOutcome> {
    const orders = rows.flatMap((row) => (row.orderId ? [row.orderId] : []));
    const payments = await this.repo.paymentsByOrder(orders);
    return this.repo.transaction(async (tx) => {
      const added = await this.repo.storeLines(
        this.adapter.provider,
        reportDateOf(day),
        rows,
        payments,
        tx,
      );
      const idOf = new Map(added.map((line) => [line.entityId, line.id]));
      const findings: Finding[] = [];
      const settled: string[] = [];
      for (const row of rows) {
        const lineId = idOf.get(row.entityId);
        if (lineId === undefined) continue;
        const payment = row.orderId ? payments.get(row.orderId) : undefined;
        const verdict = judgeLine(row, payment);
        if (payment) settled.push(payment.id);
        if (verdict === "matched") continue;
        findings.push({ kind: verdict, settlementLineId: lineId, paymentId: payment?.id ?? null });
      }
      const note = `Settled in the report of ${reportDateOf(day).toISOString().slice(0, 10)}`;
      const cleared = await this.repo.clearNotSettled(settled, note, now, tx);
      const newItems = await this.repo.fileFindings(findings, tx);
      return { newLines: added.length, newItems, cleared };
    });
  }

  /** Captured payments older than the allowance with no settlement line, within the window a run covers. */
  private async fileNotSettled(
    now: Date,
    afterDays: number,
    lookbackDays: number,
  ): Promise<number> {
    const before = new Date(now.getTime() - afterDays * DAY_MS);
    const from = new Date(before.getTime() - lookbackDays * DAY_MS);
    const ids = await this.repo.unsettledPayments(from, before);
    const findings = ids.map((paymentId) => ({
      kind: "not_settled" as const,
      settlementLineId: null,
      paymentId,
    }));
    return this.repo.transaction((tx) => this.repo.fileFindings(findings, tx));
  }
}

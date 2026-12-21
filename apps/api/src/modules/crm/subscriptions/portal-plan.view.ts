import type { PaymentClientView, PortalPlan, SubscriptionClientView } from "@ampm/core";

import { toClientMoney } from "../../../common/money.js";
import type { SubscriptionStatus } from "../../../generated/prisma/client.js";
import { statusAt } from "../../../policy/subscription-state.js";
import type { ReceiptRow, TermRow } from "./subscription-terms.repository.js";

/** A term that covers a day once it has started: running, or paused by AMPM. */
const COVERING: SubscriptionStatus[] = ["trial", "active", "expiring", "suspended"];
const ENDED: SubscriptionStatus[] = ["expired", "cancelled"];
/** The current term's statuses that offer Renew, when no renewal is waiting (D-217). */
const RENEWABLE: SubscriptionStatus[] = ["expiring", "expired"];

const iso = (date: Date | null): string | null => date?.toISOString() ?? null;

function toTermView(row: TermRow): SubscriptionClientView {
  return {
    id: row.id,
    planName: row.plan.name,
    status: row.status,
    startsAt: iso(row.startsAt),
    endsAt: iso(row.endsAt),
  };
}

const started = (row: TermRow, now: Date): boolean => row.startsAt === null || row.startsAt <= now;

/**
 * The client's plan from the account's terms (latest start first, D-217): the term covering today,
 * else the last that ended; a paid renewal still to start; and whether to offer Renew. A term past its
 * end reads as expired at once, as the hotels close then too (D-275).
 */
export function toPortalPlan(rows: readonly TermRow[], now: Date): PortalPlan {
  const terms = rows.map((row) => ({ ...row, status: statusAt(row, now) }));
  const current =
    terms.find((row) => COVERING.includes(row.status) && started(row, now)) ??
    terms.find((row) => ENDED.includes(row.status)) ??
    null;
  const waiting = terms.filter((row) => row.status === "active" && !started(row, now));
  const next = waiting.at(-1) ?? null; // latest start first, so the last waiting term starts soonest
  return {
    current: current ? toTermView(current) : null,
    next: next ? toTermView(next) : null,
    renewable: current !== null && RENEWABLE.includes(current.status) && next === null,
  };
}

/** A receipt as the client sees it: the strict client view, client money only. */
export function toReceiptView(row: ReceiptRow): PaymentClientView {
  return {
    id: row.id,
    amount: toClientMoney(row.amount),
    purpose: row.purpose,
    method: row.method,
    status: row.status,
    paidAt: iso(row.paidAt),
    createdAt: row.createdAt.toISOString(),
  };
}

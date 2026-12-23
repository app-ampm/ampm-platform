import { Injectable } from "@nestjs/common";
import {
  DUE_SOON_DAYS,
  indiaDate,
  type DueBill,
  type DueBillList,
  type DueMilestone,
  type DueMilestoneList,
  type Money,
  type PaymentsListQuery,
} from "@ampm/core";

import { toClientMoney, toInternalMoney } from "../../common/money.js";
import { isoDay } from "../../db/stored-times.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingLedger } from "../crm/ledger/wedding-ledger.js";
import { billScope, milestoneScope } from "./owed-scope.js";
import {
  OwedRepository,
  type OwedBillRow,
  type OwedMilestoneRow,
  type OwedSum,
} from "./owed.repository.js";

const NOTHING = new Prisma.Decimal(0);

type Sums = ReadonlyMap<string, Prisma.Decimal>;
type ToMoney = (amount: Prisma.Decimal) => Money;

/** How many are late, due soon and due later, and what is still owed on each kind. */
function viewsOf(owed: readonly OwedSum[], moved: Sums, toMoney: ToMoney, now: Date) {
  const today = indiaDate(now);
  const soon = indiaDate(now, DUE_SOON_DAYS);
  const viewOf = ({ dueDate }: OwedSum) => {
    if (dueDate === null || dueDate > soon) return "later";
    return dueDate < today ? "late" : "soon";
  };
  const owedIn = (view: ReturnType<typeof viewOf>) => {
    const rows = owed.filter((row) => viewOf(row) === view);
    const left = rows.reduce<Prisma.Decimal>((sum, { id, amount }) => {
      const rest = (amount ?? NOTHING).minus(moved.get(id) ?? NOTHING);
      return rest.gt(0) ? sum.plus(rest) : sum;
    }, NOTHING);
    return { count: rows.length, owed: toMoney(left) };
  };
  return { late: owedIn("late"), soon: owedIn("soon"), later: owedIn("later") };
}

const toDueMilestone = (row: OwedMilestoneRow, moved: Sums): DueMilestone => ({
  id: row.id,
  wedding: row.project,
  name: row.name,
  amount: row.amount && toClientMoney(row.amount),
  dueDate: row.dueDate && isoDay(row.dueDate),
  status: row.status,
  received: toClientMoney(moved.get(row.id) ?? NOTHING),
  invoiceNumber: row.invoices[0]?.invoiceNumber ?? null,
  saidPaidAt: row.saidPaidAt?.toISOString() ?? null,
});

const toDueBill = (row: OwedBillRow, moved: Sums): DueBill => ({
  id: row.id,
  wedding: row.project,
  party: row.direction === "received_from_hotel" ? "hotel" : "vendor",
  supplierName: row.hotel?.name ?? row.vendorName ?? "",
  number: row.invoiceNumber,
  cost: toInternalMoney(row.totalAmount),
  dueDate: isoDay(row.dueDate),
  status: row.status,
  paid: toInternalMoney(moved.get(row.id) ?? NOTHING),
});

/**
 * What is owed over every wedding (TW-82, D-325): what clients owe AMPM, for those who read their milestones, and
 * what AMPM owes hotels and vendors, each side for those who read its bills. Never one list, because the second is
 * no client's figure (A-4).
 */
@Injectable()
export class OwedLists {
  constructor(
    private readonly owed: OwedRepository,
    private readonly ledger: WeddingLedger,
  ) {}

  async milestones(
    principal: Principal,
    query: PaymentsListQuery,
    now: Date = new Date(),
  ): Promise<DueMilestoneList> {
    const scope = milestoneScope(principal);
    const [{ rows, nextCursor }, { owed, paid }] = await Promise.all([
      this.owed.milestones(scope, query, now),
      this.owed.milestoneSums(scope),
    ]);
    const moved = await this.moved("payment_milestone", rows, owed);
    return {
      items: rows.map((row) => toDueMilestone(row, moved)),
      nextCursor,
      views: { ...viewsOf(owed, moved, toClientMoney, now), paid },
    };
  }

  async bills(
    principal: Principal,
    query: PaymentsListQuery,
    now: Date = new Date(),
  ): Promise<DueBillList> {
    const scope = billScope(principal);
    const [{ rows, nextCursor }, { owed, paid }] = await Promise.all([
      this.owed.bills(scope, query, now),
      this.owed.billSums(scope),
    ]);
    const moved = await this.moved("invoice", rows, owed);
    return {
      items: rows.map((row) => toDueBill(row, moved)),
      nextCursor,
      views: { ...viewsOf(owed, moved, toInternalMoney, now), paid },
    };
  }

  private moved(
    subject: Parameters<WeddingLedger["sums"]>[0],
    rows: readonly { readonly id: string }[],
    owed: readonly OwedSum[],
  ): Promise<Sums> {
    return this.ledger.sums(subject, [...new Set([...rows, ...owed].map(({ id }) => id))]);
  }
}

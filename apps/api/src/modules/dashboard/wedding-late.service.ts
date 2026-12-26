import { Injectable } from "@nestjs/common";
import type { LateWeddingList, WeddingLate } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import type { WeddingInHand } from "../projects/wedding-lists.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { LateCheckReads } from "../readiness/late-checks.service.js";
import { LateTaskReads } from "../tasks/late-tasks.service.js";
import { UnconfirmedVendors } from "../vendors/options/unconfirmed-vendors.service.js";
import { LatePaymentReads } from "../wedding-payments/late-payments.service.js";

/** A wedding at a standstill, or over: nobody is late for it. */
const AT_REST = ["on_hold", "closed"] as const;

const isLate = ({ tasks, payments, vendors, checks }: WeddingLate): boolean =>
  [tasks, payments, vendors, checks ?? null].some((part) => part !== null);

/**
 * What is late on the weddings (TW-01, TW-32, AC-29.4, D-340): tasks nobody finished in time, payments that have not
 * come, work near its day with no vendor signed for it, and checks nobody finished before a function (D-401). Each part
 * comes from the module that owns it, which narrows it to what this person reads, and only the weddings they may open
 * are asked about.
 */
@Injectable()
export class WeddingLateReads {
  constructor(
    private readonly weddings: WeddingRecords,
    private readonly tasks: LateTaskReads,
    private readonly payments: LatePaymentReads,
    private readonly vendors: UnconfirmedVendors,
    private readonly checks: LateCheckReads,
  ) {}

  /** Every wedding in reach with something late, the soonest first. */
  async everywhere(principal: Principal, now: Date = new Date()): Promise<LateWeddingList> {
    const weddings = await this.weddings.inHand(principal);
    const lateOn = await this.lateOn(principal, weddings, now);
    const items = weddings.map((wedding) => {
      const { id, name, dateFrom, dateTo } = wedding;
      const named = { id, name, dateFrom: isoDay(dateFrom), dateTo: isoDay(dateTo) };
      return { wedding: named, ...lateOn(id) };
    });
    return { items: items.filter(isLate) };
  }

  /** What is late on one: the 404 of one that is not there when it is out of the caller's reach. */
  async on(principal: Principal, projectId: string, now: Date = new Date()): Promise<WeddingLate> {
    const wedding = await this.weddings.readable(principal, projectId);
    const isAtRest = AT_REST.some((status) => status === wedding.status);
    return (await this.lateOn(principal, isAtRest ? [] : [wedding], now))(projectId);
  }

  private async lateOn(
    principal: Principal,
    weddings: readonly Pick<WeddingInHand, "id" | "dateFrom">[],
    now: Date,
  ): Promise<(projectId: string) => WeddingLate> {
    const ids = weddings.map(({ id }) => id);
    const [tasks, payments, vendors, checks] = await Promise.all([
      this.tasks.on(principal, ids, now),
      this.payments.on(principal, ids, now),
      this.vendors.on(principal, weddings, now),
      this.checks.on(principal, ids, now),
    ]);
    return (id) => ({
      tasks: tasks.get(id) ?? null,
      payments: payments.get(id) ?? null,
      vendors: vendors.get(id) ?? null,
      ...(checks && { checks: checks.get(id) ?? null }),
    });
  }
}

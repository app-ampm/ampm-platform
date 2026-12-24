import { Injectable } from "@nestjs/common";
import {
  askedLine,
  askedShift,
  clientAmount,
  errors,
  needsSuperAdmin,
  reaches,
  shiftPercent,
  type Money,
  type MoneyShift,
} from "@ampm/core";
import { canDecideVeryLargeChange } from "@ampm/policy";

import { moneyToDecimalString, toClientMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { factsOf, LargeChanges } from "../changes/large-changes.service.js";
import { WeddingChangesRepository, type ChangeRow } from "../changes/wedding-changes.repository.js";
import { BudgetAgreedRepository, type CountedLine } from "./budget-agreed.repository.js";
import type { BudgetLineRow } from "./budget-lines.repository.js";
import { toTeamLine } from "./budget-lines.view.js";

/** An agreed amount that is about to be written, or has been: whose line, and who agreed to it or corrected it. */
export interface AgreedChange {
  readonly projectId: string;
  readonly lineId: string;
  /** The amount being written. */
  readonly approved: Money;
  readonly changedByUserId: string;
}

/** What the new amount of a line is measured against. */
interface Measured {
  readonly line: CountedLine;
  /** Every line as it stood. */
  readonly before: readonly CountedLine[];
  /** What the family was promised on this one, below zero when it saves them money. */
  readonly promised: number;
}

const minorOf = (amount: Prisma.Decimal): number => toClientMoney(amount).minor;

const sum = (amounts: readonly number[]): Money =>
  clientAmount(amounts.reduce((total, amount) => total + amount, 0));

const shiftOf = (base: Money, now: Money): MoneyShift => ({
  change: clientAmount(now.minor - base.minor),
  base,
});

/** What the family was promised on a line, at their own request, by changes people have looked at already. */
const promisedBy = (changes: readonly ChangeRow[]): number =>
  changes.reduce((total, change) => {
    const facts = factsOf(change);
    return facts.kind === "client_request" ? total + facts.amount.minor : total;
  }, 0);

/**
 * When what a family agreed to pay changes enough that others must look again (AC-25.2, R18, D-327). A line is
 * measured against the amount the team last planned around, so several small changes count once they add up; the
 * first amount a family agrees to is new, not a change. One change is noted once: for its line, or, below that
 * limit, for the whole budget.
 */
@Injectable()
export class BudgetChanges {
  constructor(
    private readonly agreed: BudgetAgreedRepository,
    private readonly noted: WeddingChangesRepository,
    private readonly changes: LargeChanges,
  ) {}

  /** Writes an agreed amount and notes the change it makes, one wedding's amounts following one another. */
  async write<T>(
    change: AgreedChange,
    save: () => Promise<T>,
    tx: Prisma.TransactionClient,
  ): Promise<T> {
    const { projectId, lineId, approved } = change;
    await this.agreed.hold(projectId, tx);
    const before = await this.agreed.lines(projectId, tx);
    const saved = await save();
    const promised = await this.noted.promised(lineId, tx);
    await this.noted.agreed(
      promised.map(({ id }) => id),
      tx,
    );
    const line = before.find(({ id, isAgreed }) => id === lineId && isAgreed);
    if (line) await this.measure(change, { line, before, promised: promisedBy(promised) }, tx);
    else await this.agreed.planAround(lineId, moneyToDecimalString(approved), tx);
    return saved;
  }

  announce(projectId: string): Promise<void> {
    return this.changes.announce(projectId);
  }

  /**
   * Refuses to put to the family what would move the whole budget further than a Project Manager may decide:
   * everything they are asked about at once, those that wait for them already among it. `asked` is what is about to
   * be put to them, by the line it is for.
   */
  async assertMayAsk(
    principal: Principal,
    budget: readonly BudgetLineRow[],
    asked: ReadonlyMap<string, Money>,
  ): Promise<void> {
    if (canDecideVeryLargeChange(toPolicyPrincipal(principal))) return;
    const limits = await this.changes.limits();
    const shift = askedShift(
      budget.map((row) => askedLine(toTeamLine(row), asked.get(row.id) ?? null)),
    );
    if (!needsSuperAdmin(shift, limits)) return;
    throw errors.forbidden(
      `This moves the whole budget by ${shiftPercent(shift)}%. Above ${limits.seniorPercent}%, a Super Admin asks the family.`,
    );
  }

  private async measure(
    { projectId, changedByUserId, approved }: AgreedChange,
    { line, before, promised }: Measured,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const limits = await this.changes.limits();
    const base = clientAmount(Math.max(minorOf(line.reviewed) + promised, 0));
    const onLine = shiftOf(base, approved);
    if (reaches(onLine, limits.linePercent)) {
      const about = { id: line.id, title: line.title };
      const facts = { kind: "budget_line", line: about, before: base, after: approved } as const;
      await this.changes.note({ projectId, changedByUserId, facts }, tx);
      await this.agreed.planAround(line.id, moneyToDecimalString(approved), tx);
      return;
    }
    // Not noted, it waits to be counted with the next one.
    await this.agreed.planAround(line.id, moneyToDecimalString(base), tx);
    const others = before.filter(({ id }) => id !== line.id);
    const total = {
      before: sum([base.minor, ...others.map(({ reviewed }) => minorOf(reviewed))]),
      after: sum([approved.minor, ...others.map((other) => minorOf(other.amount))]),
    };
    if (!reaches(shiftOf(total.before, total.after), limits.totalPercent)) return;
    const facts = { kind: "budget_total", ...total } as const;
    await this.changes.note({ projectId, changedByUserId, facts }, tx);
    await this.agreed.planAroundAll(projectId, tx);
  }
}

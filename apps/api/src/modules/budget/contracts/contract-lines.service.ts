import { Injectable } from "@nestjs/common";
import { errors, isContractSigned, type BudgetLineStatus } from "@ampm/core";
import type { BudgetReach } from "@ampm/policy";

import { BudgetLinesRepository } from "../budget-lines.repository.js";
import { BudgetWrites, type HeldBudget } from "../budget-writes.service.js";
import type { ContractRow } from "./contracts.repository.js";

/** A line as a contract moves it. */
interface Line {
  readonly id: string;
  readonly title: string;
  readonly status: BudgetLineStatus;
  /** Vendors' prices for it that wait for the family. */
  readonly vendorProposals: readonly unknown[];
}

const NOT_AGREED = (title: string): string =>
  `The family hasn’t said yes to “${title}” yet. Ask them first, or take it off this contract.`;

/** Refuses to bind AMPM to a line whose amount its family has not approved, or is deciding on again. */
function assertAgreed({ title, status, vendorProposals }: Line): void {
  if (status !== "approved") throw errors.conflict(NOT_AGREED(title));
  if (vendorProposals.length === 0) return;
  throw errors.conflict(
    `The family is deciding on a vendor’s proposal for “${title}”. Wait for their answer, or take the proposal back.`,
  );
}

/** The side of the budget a contract with a hotel or a vendor pays for. */
const sideOf = ({ partyType }: ContractRow) => (partyType === "hotel" ? "hotel" : "vendor");

/**
 * Which lines of the budget a contract with a hotel or a vendor pays for (D-324). A signed one commits them:
 * their amounts are then settled, so each must be one the family has approved. A line is on one contract at a
 * time, and comes off it when that ends.
 */
@Injectable()
export class ContractLines {
  constructor(
    private readonly writes: BudgetWrites,
    private readonly lines: BudgetLinesRepository,
  ) {}

  /** Makes these the lines it pays for: each bought from that side, read by the caller, and on no other. */
  async cover(
    held: HeldBudget,
    contract: ContractRow,
    lineIds: readonly string[],
    { readable, actorId }: { readonly readable: BudgetReach; readonly actorId: string },
  ): Promise<void> {
    const side = sideOf(contract);
    const reach = { all: false, sides: readable.sides.filter((reached) => reached === side) };
    const wanted = await this.writes.these(held, lineIds, reach);
    const isSigned = isContractSigned(contract.status);
    const covered = new Set(contract.lines.map(({ id }) => id));
    for (const row of wanted) {
      if (covered.has(row.id)) continue;
      if (row.contractId !== null) {
        throw errors.conflict(`“${row.title}” is on another contract. Take it off that one first.`);
      }
      if (isSigned) assertAgreed(row);
      const status = isSigned ? "committed" : row.status;
      await this.move(held, row, { contractId: contract.id, status }, actorId);
    }
    for (const line of contract.lines) {
      if (!lineIds.includes(line.id)) await this.letGo(held, line, contract.id, actorId);
    }
  }

  /** The contract is signed: AMPM is bound to every line it pays for. */
  async commit(held: HeldBudget, contract: ContractRow, actorId: string): Promise<void> {
    contract.lines.forEach(assertAgreed);
    for (const line of contract.lines) {
      const to = { contractId: contract.id, status: "committed" } as const;
      await this.move(held, line, to, actorId);
    }
  }

  /** The contract is over: its lines are free for another one. */
  async release(held: HeldBudget, contract: ContractRow, actorId: string): Promise<void> {
    for (const line of contract.lines) await this.letGo(held, line, contract.id, actorId);
  }

  private async letGo(
    held: HeldBudget,
    line: Line,
    contractId: string,
    actorId: string,
  ): Promise<void> {
    // Back to what the family approved; one that was never committed stays where it was.
    const status = line.status === "committed" ? "approved" : line.status;
    await this.move(held, line, { contractId: null, status }, actorId, contractId);
  }

  private async move(
    held: HeldBudget,
    line: Line,
    to: { readonly contractId: string | null; readonly status: BudgetLineStatus },
    actorId: string,
    from: string | null = to.status === "committed" ? to.contractId : null,
  ): Promise<void> {
    if (!(await this.lines.putOnContract(line, to, actorId, held.tx))) {
      throw errors.conflict(`“${line.title}” changed a moment ago. Look again`);
    }
    await this.writes.record(held, {
      action: "update",
      entityId: line.id,
      before: { status: line.status, contractId: from },
      after: to,
    });
  }
}

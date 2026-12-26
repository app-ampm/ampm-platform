import { Injectable } from "@nestjs/common";
import {
  errors,
  type BudgetLineCreateRequest,
  type BudgetLineInternalView,
  type BudgetLineUpdateRequest,
  type BudgetSide,
} from "@ampm/core";
import { budgetReach, costReach, reachesLine, type BudgetReach } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { withItsFunction } from "../../db/wedding-functions.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import {
  BudgetLinesRepository,
  type BudgetLineData,
  type BudgetLineRow,
} from "./budget-lines.repository.js";
import { asStored, toData, toPatch, toTeamLine } from "./budget-lines.view.js";
import type { LineOnWedding } from "./budget-reads.service.js";
import { BudgetWrites } from "./budget-writes.service.js";
import { CostEntriesRepository } from "./costs/cost-entries.repository.js";

/** What the family was asked to say yes to: while they decide, none of it changes under them. */
const ASKED_ABOUT = ["categoryId", "functionId", "title", "description", "estimateAmount"] as const;

const DECIDING =
  "The family is deciding on this line. Take the question back first, and then change it.";
const ON_CONTRACT =
  "This line is on a contract, which says who you buy it from. Take it off the contract first.";
const UNDER_CONTRACT =
  "This line is under a signed contract, so its amount is settled. Take it off the contract to change it.";
const VENDORS_ASKED =
  "The family is deciding on a vendor’s proposal for this line. Take the proposal back first.";
const COSTS_ON_IT = "This line has costs on it. Take them off or move them to another line first.";
const NOT_ITS_COST = "You can’t set what this line costs AMPM";
const NOT_ITS_SIDE = "You can only work on lines bought from the side you look after";

/**
 * The lines of a wedding's budget as the team keeps them (TW-36, permission-matrix §5.7). What the family
 * approved is never among the fields here (AC-36.2): their next yes changes it, or Finance.
 */
@Injectable()
export class BudgetLinesService {
  constructor(
    private readonly writes: BudgetWrites,
    private readonly lines: BudgetLinesRepository,
    private readonly costs: CostEntriesRepository,
  ) {}

  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    request: BudgetLineCreateRequest,
  ): Promise<BudgetLineInternalView> {
    const reach = budgetReach(toPolicyPrincipal(principal), "create", projectId);
    assertSide(reach, request.side);
    if (request.cost !== undefined) assertCost(principal, projectId, [request.side]);
    const data = toData(request);
    const write = this.writes.on(principal, access, projectId, async (held) => {
      await this.writes.assertRoom(held);
      await this.writes.assertCategory(held, data.categoryId);
      const row = await this.lines.create(projectId, data, staffId(principal), held.tx);
      await this.writes.record(held, { action: "create", entityId: row.id, after: data });
      return row;
    });
    return toTeamLine(await withItsFunction(write));
  }

  async update(
    principal: Principal,
    access: Access,
    { projectId, lineId }: LineOnWedding,
    request: BudgetLineUpdateRequest,
  ): Promise<BudgetLineInternalView> {
    const reach = budgetReach(toPolicyPrincipal(principal), "update", projectId);
    const write = this.writes.on(principal, access, projectId, async (held) => {
      const row = await this.writes.line(held, lineId, reach);
      const { before, after } = changesOf<Partial<BudgetLineData>>(asStored(row), toPatch(request));
      if (request.cost !== undefined) {
        assertCost(principal, projectId, [row.side, after.side ?? row.side]);
      }
      if (!isChanged({ before, after })) return row;
      assertSide(reach, after.side === undefined ? row.side : after.side);
      assertNotAsked(row, after);
      assertNotOnContract(row, after);
      assertNoVendorAsked(row, after.side !== undefined);
      if (after.categoryId !== undefined) await this.writes.assertCategory(held, after.categoryId);
      const changed = await this.lines.update(lineId, after, staffId(principal), held.tx);
      await this.writes.record(held, { action: "update", entityId: lineId, before, after });
      return changed;
    });
    return toTeamLine(await withItsFunction(write));
  }

  /** Takes off a line added by mistake. One the family is asked about, or said yes to, stays; so does one with a cost. */
  async remove(principal: Principal, access: Access, at: LineOnWedding): Promise<void> {
    const reach = budgetReach(toPolicyPrincipal(principal), "delete", at.projectId);
    await this.writes.on(principal, access, at.projectId, async (held) => {
      const row = await this.writes.line(held, at.lineId, reach);
      if (row.status === "proposed") throw errors.conflict(DECIDING);
      assertNoVendorAsked(row, true);
      if (row.approvedAmount !== null) {
        throw errors.conflict("The family approved this line, so it stays in the budget");
      }
      // What was spent on it would be in no sum any more, and the wedding's margin too high.
      if ((await this.costs.count(row.id, held.tx)) > 0) throw errors.conflict(COSTS_ON_IT);
      const gone = { deletedAt: new Date(), contractId: null };
      await this.lines.update(row.id, gone, staffId(principal), held.tx);
      const before = asStored(row);
      await this.writes.record(held, { action: "delete", entityId: row.id, before });
    });
  }
}

/** Refuses a line the person would not work on: the hotel team keeps to what hotels sell. */
function assertSide(reach: BudgetReach, side: BudgetSide | null): void {
  if (!reachesLine(reach, side)) throw errors.forbidden(NOT_ITS_SIDE);
}

/** Refuses a cost from someone who may not set it on a line as it was, or as it would be. */
function assertCost(
  principal: Principal,
  projectId: string,
  sides: readonly (BudgetSide | null)[],
): void {
  const reach = costReach(toPolicyPrincipal(principal), "update", projectId);
  if (!sides.every((side) => reachesLine(reach, side))) throw errors.forbidden(NOT_ITS_COST);
}

function assertNotAsked({ status }: BudgetLineRow, change: Partial<BudgetLineData>): void {
  if (status !== "proposed") return;
  if (ASKED_ABOUT.some((field) => change[field] !== undefined)) throw errors.conflict(DECIDING);
}

/** A vendor's price the family is deciding on needs its line, and bought from a vendor. */
function assertNoVendorAsked({ vendorProposals }: BudgetLineRow, isInTheWay: boolean): void {
  if (isInTheWay && vendorProposals.length > 0) throw errors.conflict(VENDORS_ASKED);
}

/** A line on a contract is bought from whoever that is with, and once it is signed its amount is settled. */
function assertNotOnContract(
  { status, contractId }: BudgetLineRow,
  change: Partial<BudgetLineData>,
): void {
  if (contractId !== null && change.side !== undefined) throw errors.conflict(ON_CONTRACT);
  if (status === "committed" && change.estimateAmount !== undefined) {
    throw errors.conflict(UNDER_CONTRACT);
  }
}

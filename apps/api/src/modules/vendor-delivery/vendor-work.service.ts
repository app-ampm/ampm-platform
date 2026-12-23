import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  isVendorGoingAhead,
  type VendorWedding,
  type VendorWeddingPage,
  type VendorWeddingQuery,
  type VendorWorkList,
  type VendorWorkSummary,
} from "@ampm/core";
import { billReach, canReadVendorWork, contractReach } from "@ampm/policy";

import { toInternalMoney } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import { recordScope } from "../../db/scoping.js";
import { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { NO_PAPER, VendorContracts } from "../budget/contracts/vendor-contracts.service.js";
import { VendorOptionsReads } from "../vendors/options/vendor-options-reads.service.js";
import {
  VendorOptionsRepository,
  type VendorWeddingRow,
} from "../vendors/options/vendor-options.repository.js";
import { daysOf } from "../vendors/options/vendor-options.view.js";
import { VendorBills } from "../wedding-payments/vendor-bills.service.js";

const isStanding = ({ weddingFunction }: VendorWeddingRow): boolean =>
  weddingFunction === null ||
  (weddingFunction.status !== "cancelled" && weddingFunction.deletedAt === null);

/**
 * What a vendor does for AMPM (TW-60, TW-61, D-335): its weddings with what AMPM agreed to pay and has paid, each
 * amount only for who may read it on that wedding; and, for the list, how many there are and which comes next.
 */
@Injectable()
export class VendorWork {
  constructor(
    private readonly reads: VendorOptionsReads,
    private readonly options: VendorOptionsRepository,
    private readonly contracts: VendorContracts,
    private readonly bills: VendorBills,
  ) {}

  /** The weddings a vendor was offered for: every one, or the reader's own. */
  async weddingsOf(
    principal: Principal,
    access: Access,
    vendorId: string,
    query: VendorWeddingQuery,
  ): Promise<VendorWeddingPage> {
    const { items, nextCursor } = await this.reads.weddingsOf(principal, access, vendorId, query);
    const caller = toPolicyPrincipal(principal);
    const contracted = idsWhere(items, (id) =>
      contractReach(caller, "read", id).includes("vendor"),
    );
    const billed = idsWhere(items, (id) => billReach(caller, "read", id).includes("vendor"));
    const [papers, paid] = await Promise.all([
      this.contracts.papers(contracted),
      this.bills.paid(billed),
    ]);
    return {
      nextCursor,
      items: items.map((item) => {
        if (!contracted.includes(item.id)) return item;
        const { standing: contract, cost } = papers.get(item.id) ?? NO_PAPER;
        const agreed = { ...item, contract, cost: cost && toInternalMoney(cost) };
        if (!billed.includes(item.id)) return agreed;
        return { ...agreed, paid: toInternalMoney(paid.get(item.id) ?? new Prisma.Decimal(0)) };
      }),
    };
  }

  /** What each of these vendors does, for whoever reads every wedding's vendors and AMPM's contracts with them. */
  async summaries(
    principal: Principal,
    access: Access,
    vendorIds: readonly string[],
  ): Promise<VendorWorkList> {
    if (!canReadVendorWork(toPolicyPrincipal(principal))) throw errors.forbidden();
    const today = indiaDay(new Date());
    const rows = await this.options.chosen(vendorIds, recordScope(principal, access.scope));
    const works = vendorIds.map((vendorId) => {
      const own = rows.filter((row) => row.vendorId === vendorId);
      return { vendorId, weddings: weddingsAmong(own), next: nextOf(own, today) };
    });
    const papers = await this.contracts.papers(works.flatMap(({ next }) => next?.id ?? []));
    return {
      items: works.map(({ next, ...work }): VendorWorkSummary => {
        if (next === null) return { ...work, next };
        const { standing: contract } = papers.get(next.id) ?? NO_PAPER;
        const { id, name } = next.project;
        return { ...work, next: { wedding: { id, name }, date: daysOf(next).from, contract } };
      }),
    };
  }
}

/** The options of the weddings a reader may read this of. */
const idsWhere = (
  items: readonly VendorWedding[],
  reads: (projectId: string) => boolean,
): readonly string[] => items.filter(({ wedding }) => reads(wedding.id)).map(({ id }) => id);

/** A vendor that does two things at one wedding is on one wedding. */
const weddingsAmong = (rows: readonly VendorWeddingRow[]): number =>
  new Set(rows.map(({ project }) => project.id)).size;

/** The soonest work that is not over: one under way counts, and one whose function is cancelled does not. */
function nextOf(rows: readonly VendorWeddingRow[], today: string): VendorWeddingRow | null {
  const ahead = rows
    .filter((row) => isVendorGoingAhead(row.status) && isStanding(row) && daysOf(row).to >= today)
    .sort((one, other) => daysOf(one).from.localeCompare(daysOf(other).from));
  return ahead[0] ?? null;
}

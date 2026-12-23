import { Injectable } from "@nestjs/common";
import {
  isVendorGoingAhead,
  type ReportFile,
  type VendorReport,
  type VendorReportRow,
  type WeddingReportFilters,
  type WeddingReportQuery,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { NO_PAPER, VendorContracts } from "../budget/contracts/vendor-contracts.service.js";
import {
  DeliveryStandings,
  NOTHING_TO_BRING,
} from "../vendor-delivery/delivery-standings.service.js";
import {
  VendorStandingsRepository,
  type WeddingVendorRow,
} from "../vendors/options/vendor-standings.repository.js";
import { VendorBills } from "../wedding-payments/vendor-bills.service.js";
import { internal, inWords, type ReportColumn } from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";
import { capped, countWhere, pageOf, ROWS_AND_ONE, type WholeReport } from "./report-rows.js";
import { ReportWeddings } from "./report-weddings.service.js";

const COLUMNS: readonly ReportColumn<VendorReportRow>[] = [
  internal("Wedding", ({ wedding }) => wedding.name),
  internal("Vendor", ({ vendor }) => vendor.name),
  internal("What they do", ({ category }) => category),
  internal("For", (row) => row.function ?? "The whole wedding"),
  internal("Status", ({ status }) => inWords(status)),
  internal("Contract", ({ contract }) => inWords(contract)),
  internal("Things to bring", ({ brings }) => String(brings.total)),
  internal("Accepted", ({ brings }) => String(brings.accepted)),
  internal("Late", ({ brings }) => String(brings.late)),
  internal("Bills", ({ payment }) => inWords(payment)),
];

/** Chosen by the family, and with AMPM until the work is done and after. */
const isChosen = ({ status }: VendorReportRow): boolean =>
  isVendorGoingAhead(status) || status === "completed";

/**
 * The vendors of the weddings (TW-83, §5.16 "Vendor selection, contracts, deliverables and payment status", D-342): who
 * does what, on which paper, how much has come, and where their bills stand. No amount and no bank detail is in it.
 */
@Injectable()
export class VendorReports {
  constructor(
    private readonly weddings: ReportWeddings,
    private readonly vendors: VendorStandingsRepository,
    private readonly contracts: VendorContracts,
    private readonly deliveries: DeliveryStandings,
    private readonly bills: VendorBills,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    query: WeddingReportQuery,
  ): Promise<VendorReport> {
    return pageOf(await this.whole(principal, access, query), ({ id }) => id, query);
  }

  async file(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<ReportFile> {
    const report = await this.whole(principal, access, filters);
    return this.exports.take(principal, { report: "vendors", filters, columns: COLUMNS }, report);
  }

  private async whole(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<WholeReport<VendorReportRow, VendorReport["summary"]>> {
    const taken = await this.weddings.take(principal, access, filters);
    const found = capped(await this.vendors.on(taken.ids, ROWS_AND_ONE));
    const names = new Map(taken.weddings.map(({ id, name }) => [id, name]));
    const rows = await this.rowsOf(found.rows, names);
    return { rows, summary: sumsOf(rows), truncated: taken.truncated || found.truncated };
  }

  private async rowsOf(
    vendors: readonly WeddingVendorRow[],
    weddings: ReadonlyMap<string, string>,
  ): Promise<VendorReportRow[]> {
    const ids = vendors.map(({ id }) => id);
    const now = new Date();
    const [papers, deliveries, bills] = await Promise.all([
      this.contracts.papers(ids),
      this.deliveries.on(ids, now),
      this.bills.standings(ids, now),
    ]);
    return vendors.flatMap(({ id, projectId, status, vendor, category, weddingFunction }) => {
      if (status === "cancelled" || status === "declined") return [];
      const row: VendorReportRow = {
        id,
        wedding: { id: projectId, name: weddings.get(projectId) ?? "" },
        vendor,
        category: category.name,
        function: weddingFunction?.name ?? null,
        status,
        contract: (papers.get(id) ?? NO_PAPER).standing,
        brings: deliveries.get(id) ?? NOTHING_TO_BRING,
        payment: bills.get(id) ?? "none",
      };
      return [row];
    });
  }
}

const sumsOf = (rows: readonly VendorReportRow[]): VendorReport["summary"] => ({
  vendors: rows.length,
  chosen: countWhere(rows, isChosen),
  signed: countWhere(rows, (row) => isChosen(row) && row.contract === "signed"),
  withLate: countWhere(rows, ({ brings }) => brings.late > 0),
  latePayments: countWhere(rows, ({ payment }) => payment === "late"),
});

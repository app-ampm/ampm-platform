import { Injectable } from "@nestjs/common";
import {
  indiaDay,
  internalAmount,
  leftOf,
  type AccountLeft,
  type ClosingFinanceRow,
  type ClosingReport,
  type ClosingReportAnswer,
  type ClosingReportRow,
  type KeptFigures,
  type ReportFile,
  type WeddingReportFilters,
  type WeddingReportQuery,
} from "@ampm/core";
import { readClassesOf, reportRow } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ClosingLists } from "../closing/closing-list.service.js";
import { AccountStandings, NO_ACCOUNT } from "../final-account/account-standings.service.js";
import { IncidentStandings, NO_INCIDENTS } from "../incidents/incident-standings.service.js";
import type { ReportWeddingRow } from "../projects/wedding-lists.repository.js";
import { NO_TASKS, TaskStandings } from "../tasks/task-standings.service.js";
import {
  finance,
  internal,
  inWords,
  open,
  rupees,
  weddingColumns,
  type ReportColumn,
} from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";
import { ReportLooks } from "./report-looks.service.js";
import { countWhere, pageOf, total, type WholeReport } from "./report-rows.js";
import { isInHand, ReportWeddings, toReportedWedding } from "./report-weddings.service.js";

const COLUMNS: readonly ReportColumn<ClosingFinanceRow>[] = [
  ...weddingColumns<ClosingFinanceRow>(),
  open("Run by", ({ lead }) => lead),
  internal("Tasks late", ({ lateTasks }) => String(lateTasks)),
  internal("Incidents to fix", ({ incidents }) => String(incidents.open)),
  internal("Serious ones", ({ incidents }) => String(incidents.serious)),
  internal("Incidents fixed", ({ incidents }) => String(incidents.fixed)),
  internal("Left before closing", ({ closing }) => (closing ? String(closing.left) : "")),
  internal("Closed on", ({ closing }) => closing?.closedOn ?? ""),
  internal("Final account", ({ account }) => inWords(account)),
  finance("Billed (INR)", ({ left }) => (left ? rupees(left.billed) : "")),
  finance("Cost (INR)", ({ left }) => (left ? rupees(left.cost) : "")),
  finance("Margin (INR)", ({ left }) => (left ? rupees(left.margin) : "")),
  finance("Margin (%)", ({ left }) => left?.marginPercent?.toFixed(1) ?? ""),
];

interface Whole extends WholeReport<ClosingReportRow, ClosingReport["summary"]> {
  /** What each account said as it was prepared, for those who read it. */
  readonly kept: ReadonlyMap<string, KeptFigures>;
}

/**
 * What is still open on the weddings (TW-83, §5.16 "Overdue tasks, incidents, final reconciliation, closure report",
 * AC-30.1 to AC-30.3, D-430). What each of them left is Finance's and the Super Admin's, in an answer of its own; a look
 * at that one is written down.
 */
@Injectable()
export class ClosingReports {
  constructor(
    private readonly weddings: ReportWeddings,
    private readonly tasks: TaskStandings,
    private readonly incidents: IncidentStandings,
    private readonly accounts: AccountStandings,
    private readonly lists: ClosingLists,
    private readonly looks: ReportLooks,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    query: WeddingReportQuery,
  ): Promise<ClosingReportAnswer> {
    const whole = await this.whole(principal, access, query);
    const idOf = ({ wedding }: ClosingReportRow) => wedding.id;
    const classes = readClassesOf(toPolicyPrincipal(principal), reportRow("closing"));
    if (!classes?.has("RESTRICTED-FINANCE")) return pageOf(whole, idOf, query);
    const left = leftIn([...whole.kept.values()]);
    const page = pageOf(
      { rows: withLeft(whole), summary: { ...whole.summary, left }, truncated: whole.truncated },
      idOf,
      query,
    );
    await this.looks.note("closing", query, page.items.length);
    return page;
  }

  async file(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<ReportFile> {
    const whole = await this.whole(principal, access, filters);
    const report = { rows: withLeft(whole), truncated: whole.truncated };
    return this.exports.take(principal, { report: "closing", filters, columns: COLUMNS }, report);
  }

  private async whole(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<Whole> {
    const { weddings, ids, truncated } = await this.weddings.take(principal, access, filters);
    const [tasks, incidents, accounts, left] = await Promise.all([
      this.tasks.on(ids, new Date()),
      this.incidents.on(ids),
      this.accounts.on(ids),
      this.leftToSettle(weddings),
    ]);
    const rows = weddings.map((wedding) => ({
      wedding: toReportedWedding(wedding),
      lead: wedding.projectLead.name,
      // Nothing is late on a wedding that is on hold or over.
      lateTasks: isInHand(wedding) ? (tasks.get(wedding.id) ?? NO_TASKS).late : 0,
      incidents: incidents.get(wedding.id) ?? NO_INCIDENTS,
      closing: closingOf(wedding, left.get(wedding.id)),
      account: (accounts.get(wedding.id) ?? NO_ACCOUNT).status,
    }));
    const kept = new Map(
      [...accounts].flatMap(([id, account]) => (account.kept ? [[id, account.kept] as const] : [])),
    );
    return { rows, summary: sumsOf(rows), truncated, kept };
  }

  /** How many items are left at each wedding that is being closed: few at any time, and each asks its own records. */
  private async leftToSettle(
    weddings: readonly ReportWeddingRow[],
  ): Promise<ReadonlyMap<string, number>> {
    const left = new Map<string, number>();
    for (const { id } of weddings.filter(({ status }) => status === "closure"))
      left.set(id, await this.lists.leftOf(id));
    return left;
  }
}

function closingOf(
  { status, closedAt }: ReportWeddingRow,
  left: number | undefined,
): ClosingReportRow["closing"] {
  if (status === "closed") return { left: 0, closedOn: closedAt && indiaDay(closedAt) };
  return left === undefined ? null : { left, closedOn: null };
}

/** What these accounts left together; null for none. */
function leftIn(accounts: readonly KeptFigures[]): AccountLeft | null {
  if (accounts.length === 0) return null;
  const sum = (of: (account: KeptFigures) => KeptFigures["billed"]) =>
    internalAmount(total(accounts, (account) => of(account).minor));
  const billed = sum((account) => account.billed);
  const costs = {
    hotelCost: sum((account) => account.hotelCost),
    vendorCost: sum((account) => account.vendorCost),
    otherCost: sum((account) => account.otherCost),
  };
  return { billed, ...leftOf({ billed, ...costs }) };
}

const withLeft = ({ rows, kept }: Whole): ClosingFinanceRow[] =>
  rows.map((row) => {
    const account = kept.get(row.wedding.id);
    return { ...row, left: account ? leftIn([account]) : null };
  });

const isStillOpen = ({ lateTasks, incidents, closing }: ClosingReportRow): boolean =>
  lateTasks > 0 || incidents.open > 0 || (closing?.left ?? 0) > 0;

const sumsOf = (rows: readonly ClosingReportRow[]): ClosingReport["summary"] => ({
  weddings: rows.length,
  withOpen: countWhere(rows, isStillOpen),
  lateTasks: total(rows, ({ lateTasks }) => lateTasks),
  openIncidents: total(rows, ({ incidents }) => incidents.open),
  seriousIncidents: total(rows, ({ incidents }) => incidents.serious),
  closing: countWhere(rows, ({ wedding }) => wedding.status === "closure"),
  accountsToApprove: countWhere(
    rows,
    ({ closing, account }) => closing !== null && account !== "approved",
  ),
});

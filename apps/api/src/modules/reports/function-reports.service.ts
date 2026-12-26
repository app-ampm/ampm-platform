import { Injectable } from "@nestjs/common";
import {
  functionStartsAt,
  type FunctionReport,
  type FunctionReportRow,
  type ReportFile,
  type WeddingReportFilters,
  type WeddingReportQuery,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { clockTime, isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import type { FunctionOnWedding } from "../functions/wedding-functions.repository.js";
import { CheckStandings, NO_CHECKS } from "../readiness/check-standings.service.js";
import { NO_SHEET, SheetStandings } from "../run-of-show/sheet-standings.service.js";
import { internal, inWords, yesOrNo, type ReportColumn } from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";
import { capped, countWhere, pageOf, ROWS_AND_ONE, type WholeReport } from "./report-rows.js";
import { ReportWeddings } from "./report-weddings.service.js";

const MINUTE_MS = 60_000;
/** Nobody calls a few minutes late. */
const IN_TIME_MINUTES = 5;

const COLUMNS: readonly ReportColumn<FunctionReportRow>[] = [
  internal("Wedding", ({ wedding }) => wedding.name),
  internal("Function", ({ name }) => name),
  internal("Day", ({ date }) => date),
  internal("Starts", ({ startTime }) => startTime ?? ""),
  internal("Ends", ({ endTime }) => endTime ?? ""),
  internal("How ready", ({ readiness }) => inWords(readiness)),
  internal("Checks", ({ checks }) => String(checks.total)),
  internal("Checks met", ({ checks }) => String(checks.met)),
  internal("Checks stuck", ({ checks }) => String(checks.stuck)),
  internal("Cues", ({ cues }) => String(cues.total)),
  internal("Cues done", ({ cues }) => String(cues.done)),
  internal("Cues skipped", ({ cues }) => String(cues.skipped)),
  internal("Version sent", ({ sent }) => (sent ? String(sent.version) : "")),
  internal("Changed since", ({ sent }) => (sent ? yesOrNo(sent.isBehind) : "")),
  internal("Minutes late", ({ minutesLate }) => minutesLate?.toString() ?? ""),
];

/**
 * How the functions of the weddings are prepared and run (TW-83, §5.16 "Function schedules, run-of-show, production
 * readiness", AC-30.1 to AC-30.3, D-430): counts alone. What a check or a cue says is on the wedding's own pages.
 */
@Injectable()
export class FunctionReports {
  constructor(
    private readonly weddings: ReportWeddings,
    private readonly functions: StandingFunctions,
    private readonly checks: CheckStandings,
    private readonly sheets: SheetStandings,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    query: WeddingReportQuery,
  ): Promise<FunctionReport> {
    return pageOf(await this.whole(principal, access, query), ({ id }) => id, query);
  }

  async file(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<ReportFile> {
    const report = await this.whole(principal, access, filters);
    return this.exports.take(principal, { report: "functions", filters, columns: COLUMNS }, report);
  }

  private async whole(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<WholeReport<FunctionReportRow, FunctionReport["summary"]>> {
    const taken = await this.weddings.take(principal, access, filters);
    const found = capped(await this.functions.onWeddings(taken.ids, ROWS_AND_ONE));
    const [checks, sheets] = await Promise.all([
      this.checks.on(taken.ids, new Date()),
      this.sheets.of(found.rows.map((fn) => ({ id: fn.id, hasBegun: hasBegun(fn) }))),
    ]);
    const names = new Map(taken.weddings.map(({ id, name }) => [id, name]));
    const rows = found.rows.map((fn) => ({
      ...whenOf(fn),
      wedding: { id: fn.projectId, name: names.get(fn.projectId) ?? "" },
      checks: checks.get(fn.id) ?? NO_CHECKS,
      ...(sheets.get(fn.id) ?? NO_SHEET),
    }));
    return { rows, summary: sumsOf(rows), truncated: taken.truncated || found.truncated };
  }
}

const hasBegun = ({ readinessStatus }: FunctionOnWedding): boolean =>
  readinessStatus === "live" || readinessStatus === "completed";

/** A function with its times and how far it is, from its own record. */
function whenOf(fn: FunctionOnWedding) {
  const date = isoDay(fn.functionDate);
  const startTime = fn.startTime && clockTime(fn.startTime);
  const late =
    fn.wentLiveAt && startTime
      ? fn.wentLiveAt.getTime() - functionStartsAt({ functionDate: date, startTime }).getTime()
      : null;
  const minutes = late === null ? null : Math.floor(late / MINUTE_MS);
  return {
    id: fn.id,
    name: fn.name,
    date,
    startTime,
    endTime: fn.endTime && clockTime(fn.endTime),
    readiness: fn.readinessStatus,
    minutesLate: minutes !== null && minutes < IN_TIME_MINUTES ? 0 : minutes,
  };
}

const isToCome = ({ readiness }: FunctionReportRow): boolean =>
  readiness !== "live" && readiness !== "completed";

function sumsOf(rows: readonly FunctionReportRow[]): FunctionReport["summary"] {
  const coming = rows.filter(isToCome);
  return {
    functions: rows.length,
    toCome: coming.length,
    ready: countWhere(coming, ({ readiness }) => readiness === "ready"),
    stuck: countWhere(coming, ({ readiness }) => readiness === "blocked"),
    unsent: countWhere(coming, ({ sent }) => sent === null || sent.isBehind),
    begun: rows.length - coming.length,
    late: countWhere(rows, ({ minutesLate }) => minutesLate !== null && minutesLate > 0),
  };
}

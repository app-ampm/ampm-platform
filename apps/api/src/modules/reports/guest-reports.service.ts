import { Injectable } from "@nestjs/common";
import {
  VEG_DIETS,
  type DietaryPreference,
  type GuestReport,
  type GuestReportRow,
  type ReportFile,
  type WeddingReportFilters,
  type WeddingReportQuery,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { GuestStandings } from "../guests/guest-standings.service.js";
import { internal, type ReportColumn } from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";
import { capped, pageOf, ROWS_AND_ONE, total, type WholeReport } from "./report-rows.js";
import { ReportWeddings } from "./report-weddings.service.js";

const eating = (header: string, which: readonly (DietaryPreference | null)[]) =>
  internal<GuestReportRow>(header, ({ diets }) =>
    String(
      total(
        diets.filter(({ diet }) => which.includes(diet)),
        ({ guests }) => guests,
      ),
    ),
  );

const COLUMNS: readonly ReportColumn<GuestReportRow>[] = [
  internal("Wedding", ({ wedding }) => wedding.name),
  internal("Function", ({ name }) => name),
  internal("Day", ({ date }) => date),
  internal("Time", ({ startTime }) => startTime ?? ""),
  internal("Asked", ({ invited }) => String(invited)),
  internal("Coming", ({ coming }) => String(coming)),
  internal("Not coming", ({ notComing }) => String(notComing)),
  internal("Maybe", ({ maybe }) => String(maybe)),
  internal("No answer yet", ({ noReply }) => String(noReply)),
  eating("Veg plates", VEG_DIETS),
  eating("Jain (in veg)", ["jain"]),
  eating("Vegan (in veg)", ["vegan"]),
  eating("Non-veg plates", ["non_veg"]),
  eating("Eggetarian plates", ["eggetarian"]),
  eating("Other food", ["other"]),
  eating("Food not asked", [null]),
  internal("Children coming", ({ children }) => String(children)),
  internal("Infants coming", ({ infants }) => String(infants)),
];

/**
 * How the guests of the weddings answered, function by function (TW-83, §5.16 "RSVP progress and function attendance",
 * AC-30.1 to AC-30.3, D-377): numbers alone, the same the headcount shows. No guest is named in it.
 */
@Injectable()
export class GuestReports {
  constructor(
    private readonly weddings: ReportWeddings,
    private readonly guests: GuestStandings,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    query: WeddingReportQuery,
  ): Promise<GuestReport> {
    return pageOf(await this.whole(principal, access, query), ({ id }) => id, query);
  }

  async file(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<ReportFile> {
    const report = await this.whole(principal, access, filters);
    return this.exports.take(principal, { report: "guests", filters, columns: COLUMNS }, report);
  }

  private async whole(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<WholeReport<GuestReportRow, GuestReport["summary"]>> {
    const taken = await this.weddings.take(principal, access, filters);
    const [functions, summary] = await Promise.all([
      this.guests.functions(taken.ids, ROWS_AND_ONE),
      this.guests.totals(taken.ids),
    ]);
    const { rows, truncated } = capped(functions);
    const names = new Map(taken.weddings.map(({ id, name }) => [id, name]));
    return {
      rows: rows.map(({ projectId, headcount }) => ({
        ...headcount,
        wedding: { id: projectId, name: names.get(projectId) ?? "" },
      })),
      summary,
      truncated: taken.truncated || truncated,
    };
  }
}

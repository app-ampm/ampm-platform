import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  weddingReportFilters,
  weddingReportQuery,
  type ClosingReportAnswer,
  type FunctionReport,
  type ReportFile,
  type WeddingReportFilters,
  type WeddingReportQuery,
} from "@ampm/core";
import { reportKey } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { ZodQuery } from "../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ClosingReports } from "./closing-reports.service.js";
import { FunctionReports } from "./function-reports.service.js";

const ACROSS = { acrossProjects: true } as const;

/**
 * The two reports on running and closing weddings (TW-83, D-430), behind the wedding day's own switch. The note of who took
 * one as a file is `ReportExports`'s.
 */
@Controller("projects-admin/reports")
@UseGuards(WeddingDayGuard)
export class DayReportsController {
  constructor(
    private readonly functionReports: FunctionReports,
    private readonly closingReports: ClosingReports,
  ) {}

  /** How each function is prepared, and when it began. */
  @Get("functions")
  @RequirePermission(reportKey("functions", "read"), ACROSS)
  functions(
    @ZodQuery(weddingReportQuery) query: WeddingReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FunctionReport> {
    return this.functionReports.page(principal, access, query);
  }

  @Get("functions/export")
  @RequirePermission(reportKey("functions", "export"), ACROSS)
  functionsFile(
    @ZodQuery(weddingReportFilters) filters: WeddingReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.functionReports.file(principal, access, filters);
  }

  /** What is late, what went wrong, and what is left before each wedding is closed. */
  @Get("closing")
  @RequirePermission(reportKey("closing", "read"), ACROSS)
  closing(
    @ZodQuery(weddingReportQuery) query: WeddingReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ClosingReportAnswer> {
    return this.closingReports.page(principal, access, query);
  }

  @Get("closing/export")
  @RequirePermission(reportKey("closing", "export"), ACROSS)
  closingFile(
    @ZodQuery(weddingReportFilters) filters: WeddingReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.closingReports.file(principal, access, filters);
  }
}

import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  weddingReportFilters,
  weddingReportQuery,
  type GuestReport,
  type ReportFile,
  type WeddingReportFilters,
  type WeddingReportQuery,
} from "@ampm/core";
import { reportKey } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { ZodQuery } from "../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { GuestReports } from "./guest-reports.service.js";

const ACROSS = { acrossProjects: true } as const;

/** The report on how guests answered (TW-83, D-377): one of the weddings' reports, behind the guests' own switch. */
@Controller("projects-admin/reports/guests")
@UseGuards(GuestsFeatureGuard)
export class GuestReportsController {
  constructor(private readonly reports: GuestReports) {}

  @Get()
  @RequirePermission(reportKey("guests", "read"), ACROSS)
  page(
    @ZodQuery(weddingReportQuery) query: WeddingReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestReport> {
    return this.reports.page(principal, access, query);
  }

  /** The same as a file; the note of who took it is `ReportExports`'s. */
  @Get("export")
  @RequirePermission(reportKey("guests", "export"), ACROSS)
  file(
    @ZodQuery(weddingReportFilters) filters: WeddingReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.reports.file(principal, access, filters);
  }
}

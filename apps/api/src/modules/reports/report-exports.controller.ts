import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  answerReportFilters,
  hotelRequestReportFilters,
  weddingReportFilters,
  type AnswerReportFilters,
  type HotelRequestReportFilters,
  type ReportFile,
  type WeddingReportFilters,
} from "@ampm/core";
import { reportKey } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { ZodQuery } from "../../common/zod.js";
import { CurrentAccess, CurrentPrincipal, RequirePermission } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { AnswerReports } from "./answer-reports.service.js";
import { BudgetReports } from "./budget-reports.service.js";
import { HotelRequestReports } from "./hotel-request-reports.service.js";
import { MarginReports } from "./margin-reports.service.js";
import { ProgressReports } from "./progress-reports.service.js";
import { VendorReports } from "./vendor-reports.service.js";

const TAKEN = { acrossProjects: true } as const;

/**
 * The same reports to keep as a file (AC-12.6, D-342), each by the key that lets it leave AMPM and narrowed to the
 * weddings that key reaches. What is in the file, and the note of who took it, is `ReportExports`'s.
 */
@Controller("projects-admin/reports")
@UseGuards(WeddingsFeatureGuard)
export class ReportExportsController {
  constructor(
    private readonly progressReports: ProgressReports,
    private readonly answerReports: AnswerReports,
    private readonly budgetReports: BudgetReports,
    private readonly marginReports: MarginReports,
    private readonly vendorReports: VendorReports,
    private readonly hotelRequestReports: HotelRequestReports,
  ) {}

  @Get("weddings/export")
  @RequirePermission(reportKey("weddings", "export"), TAKEN)
  progress(
    @ZodQuery(weddingReportFilters) filters: WeddingReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.progressReports.file(principal, access, filters);
  }

  @Get("answers/export")
  @RequirePermission(reportKey("answers", "export"), TAKEN)
  answers(
    @ZodQuery(answerReportFilters) filters: AnswerReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.answerReports.file(principal, access, filters);
  }

  @Get("budgets/export")
  @RequirePermission(reportKey("budgets", "export"), TAKEN)
  budgets(
    @ZodQuery(weddingReportFilters) filters: WeddingReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.budgetReports.file(principal, access, filters);
  }

  @Get("margins/export")
  @RequirePermission(reportKey("margins", "export"), TAKEN)
  margins(
    @ZodQuery(weddingReportFilters) filters: WeddingReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.marginReports.file(principal, access, filters);
  }

  @Get("vendors/export")
  @RequirePermission(reportKey("vendors", "export"), TAKEN)
  vendors(
    @ZodQuery(weddingReportFilters) filters: WeddingReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.vendorReports.file(principal, access, filters);
  }

  @Get("hotel-requests/export")
  @RequirePermission(reportKey("hotel-requests", "export"), TAKEN)
  hotelRequests(
    @ZodQuery(hotelRequestReportFilters) filters: HotelRequestReportFilters,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ReportFile> {
    return this.hotelRequestReports.file(principal, access, filters);
  }
}

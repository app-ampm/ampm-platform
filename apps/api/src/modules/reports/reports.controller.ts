import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  answerReportQuery,
  hotelRequestReportQuery,
  weddingReportQuery,
  type AnswerReport,
  type AnswerReportQuery,
  type BudgetReport,
  type HotelRequestReport,
  type HotelRequestReportQuery,
  type MarginReport,
  type ProgressReport,
  type VendorReport,
  type WeddingReportQuery,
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

const RUN = { acrossProjects: true } as const;

/**
 * The reports over AMPM's weddings (TW-83, permission-matrix §5.16, D-342), behind the `weddings` switch. Each is run
 * by its own key, and whoever is on some of the weddings alone reads those. A page of rows, with the sums of all.
 */
@Controller("projects-admin/reports")
@UseGuards(WeddingsFeatureGuard)
export class ReportsController {
  constructor(
    private readonly progressReports: ProgressReports,
    private readonly answerReports: AnswerReports,
    private readonly budgetReports: BudgetReports,
    private readonly marginReports: MarginReports,
    private readonly vendorReports: VendorReports,
    private readonly hotelRequestReports: HotelRequestReports,
  ) {}

  /** How each wedding is coming along. */
  @Get("weddings")
  @RequirePermission(reportKey("weddings", "read"), RUN)
  progress(
    @ZodQuery(weddingReportQuery) query: WeddingReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ProgressReport> {
    return this.progressReports.page(principal, access, query);
  }

  /** What the families were asked, and when they answered. */
  @Get("answers")
  @RequirePermission(reportKey("answers", "read"), RUN)
  answers(
    @ZodQuery(answerReportQuery) query: AnswerReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<AnswerReport> {
    return this.answerReports.page(principal, access, query);
  }

  /** What the families pay: client-facing amounts alone. */
  @Get("budgets")
  @RequirePermission(reportKey("budgets", "read"), RUN)
  budgets(
    @ZodQuery(weddingReportQuery) query: WeddingReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<BudgetReport> {
    return this.budgetReports.page(principal, access, query);
  }

  /** What the weddings cost AMPM and leave it. RESTRICTED-FINANCE; every read is audited in the service. */
  @Get("margins")
  @RequirePermission(reportKey("margins", "read"), RUN)
  margins(
    @ZodQuery(weddingReportQuery) query: WeddingReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<MarginReport> {
    return this.marginReports.page(principal, access, query);
  }

  /** The vendors of the weddings, with no amount. */
  @Get("vendors")
  @RequirePermission(reportKey("vendors", "read"), RUN)
  vendors(
    @ZodQuery(weddingReportQuery) query: WeddingReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<VendorReport> {
    return this.vendorReports.page(principal, access, query);
  }

  /** What clients asked of hotels, and what became of it. */
  @Get("hotel-requests")
  @RequirePermission(reportKey("hotel-requests", "read"), RUN)
  hotelRequests(
    @ZodQuery(hotelRequestReportQuery) query: HotelRequestReportQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelRequestReport> {
    return this.hotelRequestReports.page(principal, access, query);
  }
}

import { Injectable } from "@nestjs/common";
import type { WeddingReportFilters } from "@ampm/core";
import type { WeddingReport } from "@ampm/policy";

import { AuditService } from "../../policy/audit.service.js";
import { WHOLE_REPORT } from "./report-exports.service.js";

/** Writes down that somebody looked at a report that holds what AMPM pays and keeps (permission-matrix §9). */
@Injectable()
export class ReportLooks {
  constructor(private readonly audit: AuditService) {}

  /** `count` is how many rows they were shown. */
  async note(report: WeddingReport, filters: WeddingReportFilters, count: number): Promise<void> {
    const { weddings, projectId } = filters;
    await this.audit.record({
      action: "restricted_read",
      entityType: "report",
      entityId: WHOLE_REPORT,
      projectId,
      after: { report, filters: { weddings, projectId }, count },
    });
  }
}

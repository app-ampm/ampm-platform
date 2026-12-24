import { Injectable } from "@nestjs/common";
import { csvText, errors, indiaDay, type ReportFile } from "@ampm/core";
import { exportClassesOf, reportRow, type VisibilityClass, type WeddingReport } from "@ampm/policy";

import { AuditService } from "../../policy/audit.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import type { ReportColumn } from "./report-cells.js";
import type { WholeReport } from "./report-rows.js";

/** The all-zero id: what is audited is a report, and not one record. */
export const WHOLE_REPORT = "00000000-0000-0000-0000-000000000000";

/** What was asked for, kept with the note of who took it. */
type Filters = Readonly<Record<string, string | undefined>>;

interface Taken<Row> {
  readonly report: WeddingReport;
  readonly filters: Filters;
  readonly columns: readonly ReportColumn<Row>[];
  /** What the file is for: without the right to it there is no file at all, and not one with the rest. */
  readonly holds?: VisibilityClass;
}

/**
 * The one way a report leaves AMPM as a file (§4 P-10, §5.16, AC-12.6, D-342). Every column says what class of thing it
 * holds, and only those this person may take are written: finance for Finance and the Super Admin alone, and bank
 * details, guests' health and identity papers for nobody. Who took it, with which filters and how many rows, is in the
 * audit log before the file is out of the building (§9).
 */
@Injectable()
export class ReportExports {
  constructor(private readonly audit: AuditService) {}

  async take<Row>(
    principal: Principal,
    { report, filters, columns, holds }: Taken<Row>,
    { rows, truncated }: Pick<WholeReport<Row, unknown>, "rows" | "truncated">,
  ): Promise<ReportFile> {
    const classes = exportClassesOf(toPolicyPrincipal(principal), reportRow(report));
    if (!classes || (holds !== undefined && !classes.has(holds))) throw errors.notFound();
    const taken = columns.filter(({ visibility }) => classes.has(visibility));
    const rowCount = rows.length;
    await this.audit.record({
      action: "export",
      entityType: "report",
      entityId: WHOLE_REPORT,
      projectId: filters.projectId,
      after: { report, filters, rowCount, truncated },
      // The filters and a count, and nothing of what is in the file.
      maskImages: false,
    });
    const lines = rows.map((row) => taken.map(({ text }) => text(row)));
    return {
      fileName: `ampm-${report}-${indiaDay(new Date())}.csv`,
      csv: csvText([taken.map(({ header }) => header), ...lines]),
      rowCount,
      truncated,
    };
  }
}

import { Injectable } from "@nestjs/common";
import type { ReportedWedding, WeddingReportFilters } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import type { ReportWeddingRow } from "../projects/wedding-lists.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { capped, ROWS_AND_ONE } from "./report-rows.js";

/** Which weddings, whatever else a report is asked for. */
type WeddingsAsked = Pick<WeddingReportFilters, "weddings" | "projectId">;

/** The weddings a report is about, and whether there are more than it holds. */
export interface WeddingsTaken {
  readonly weddings: readonly ReportWeddingRow[];
  readonly ids: readonly string[];
  readonly truncated: boolean;
}

/** The weddings a report is about: those its own right reaches, or the 404 of one asked for by name that it does not. */
@Injectable()
export class ReportWeddings {
  constructor(private readonly records: WeddingRecords) {}

  async take(
    principal: Principal,
    access: Access,
    { weddings, projectId }: WeddingsAsked,
  ): Promise<WeddingsTaken> {
    const ask = { weddings, projectId };
    const found = await this.records.forReport(principal, access, ask, ROWS_AND_ONE);
    const { rows, truncated } = capped(found);
    return { weddings: rows, ids: rows.map(({ id }) => id), truncated };
  }
}

/** A wedding as a row names it. */
export function toReportedWedding(row: ReportWeddingRow): ReportedWedding {
  const { id, code, name, datesTentative, status, account, dateFrom, dateTo } = row;
  const days = { dateFrom: isoDay(dateFrom), dateTo: isoDay(dateTo) };
  return { id, code, name, client: account.name, ...days, datesTentative, status };
}

/** Whether anybody is waited for: not on a wedding that is on hold or over, as the team's home has it (D-340). */
export const isInHand = ({ status }: Pick<ReportWeddingRow, "status">): boolean =>
  status !== "on_hold" && status !== "closed";

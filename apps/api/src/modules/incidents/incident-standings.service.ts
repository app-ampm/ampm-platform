import { Injectable } from "@nestjs/common";
import { isIncidentOpen, isIncidentSerious, type ClosingReportRow } from "@ampm/core";

import { IncidentsRepository } from "./incidents.repository.js";

export type IncidentCounts = ClosingReportRow["incidents"];

export const NO_INCIDENTS: IncidentCounts = { open: 0, serious: 0, fixed: 0 };

/**
 * How many incidents some weddings had and still have, for the report of what is open (TW-83, D-430). The caller has shown
 * that it reaches those weddings by the report's own right. A wedding without any is not in the answer.
 */
@Injectable()
export class IncidentStandings {
  constructor(private readonly incidents: IncidentsRepository) {}

  async on(projectIds: readonly string[]): Promise<ReadonlyMap<string, IncidentCounts>> {
    const standings = new Map<string, IncidentCounts>();
    for (const { projectId, status, severity, count } of await this.incidents.counts(projectIds)) {
      const { open, serious, fixed } = standings.get(projectId) ?? NO_INCIDENTS;
      const isOpen = isIncidentOpen(status);
      standings.set(projectId, {
        open: open + (isOpen ? count : 0),
        serious: serious + (isOpen && isIncidentSerious(severity) ? count : 0),
        fixed: fixed + (isOpen ? 0 : count),
      });
    }
    return standings;
  }
}

import { Injectable } from "@nestjs/common";
import { errors, MAX_INCIDENT_LINES } from "@ampm/core";

import type { FromList } from "../../common/as-seen.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { INCIDENT } from "./incident-keys.js";
import {
  IncidentsRepository,
  type IncidentLineData,
  type IncidentPatch,
  type IncidentRow,
} from "./incidents.repository.js";

/** One incident of one wedding. */
export interface IncidentAt {
  readonly projectId: string;
  readonly incidentId: string;
}

/** What one change writes: on the incident, among its lines, and in the audit log. */
export interface IncidentStep {
  readonly patch: IncidentPatch;
  readonly line?: IncidentLineData;
  readonly before: object;
  readonly after: object;
}

const TOO_LONG = "That’s as much as one incident holds. Report what is new as another";

/**
 * One change of an incident, whoever makes it: the wedding is held, the incident is there, and what is done, its line and
 * its place in the history are written together.
 */
@Injectable()
export class IncidentRecord {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly incidents: IncidentsRepository,
    private readonly audit: AuditService,
  ) {}

  /**
   * Answers with the incident as it was, and whether anything changed: `change` gives null when nothing had to. One from
   * a phone's list is written down with it.
   */
  write(
    at: IncidentAt,
    actorId: string | null,
    change: (row: IncidentRow) => IncidentStep | null,
    writeDown?: FromList["writeDown"],
  ): Promise<{ readonly row: IncidentRow; readonly isChanged: boolean }> {
    const { projectId, incidentId } = at;
    return this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await writeDown?.(tx);
      const row = await this.incidents.find(at, tx);
      if (!row) throw errors.notFound();
      const step = change(row);
      if (!step) return { row, isChanged: false };
      if (step.line?.kind === "note" && row.updates.length >= MAX_INCIDENT_LINES) {
        throw errors.conflict(TOO_LONG);
      }
      await this.incidents.update(incidentId, step.patch, actorId, tx);
      if (step.line) await this.incidents.addLines(incidentId, [step.line], tx);
      const { before, after } = step;
      const event = { action: "update", entityType: INCIDENT, entityId: incidentId } as const;
      await this.audit.record({ ...event, projectId, before, after }, tx);
      return { row, isChanged: true };
    });
  }
}

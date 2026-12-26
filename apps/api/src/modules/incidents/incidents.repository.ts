import { Injectable } from "@nestjs/common";
import type { IncidentPolicy } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { IncidentAt } from "./incident-record.service.js";

type Tx = Prisma.TransactionClient;

const MINUTE_MS = 60_000;
const NAME = { select: { name: true } } as const;

const INCIDENT = {
  id: true,
  functionId: true,
  category: true,
  severity: true,
  title: true,
  description: true,
  status: true,
  reportedByUserId: true,
  reporter: NAME,
  reportedAt: true,
  openSince: true,
  assignedUserId: true,
  holder: { select: { name: true, phone: true } },
  assignedName: true,
  assignedPhone: true,
  nextCheckAt: true,
  escalatedAt: true,
  resolvedAt: true,
  fixer: NAME,
  resolutionNotes: true,
  clientVisible: true,
  version: true,
  updates: {
    orderBy: [{ happenedAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: { id: true, kind: true, happenedAt: true, author: NAME, toName: true, body: true },
  },
  photos: {
    where: { deletedAt: null },
    orderBy: [{ takenAt: "asc" }, { id: "asc" }],
    select: { id: true, takenAt: true, taker: { select: { id: true, name: true } } },
  },
} as const satisfies Prisma.IncidentSelect;

export type IncidentRow = Prisma.IncidentGetPayload<{ select: typeof INCIDENT }>;

/** How many are as bad as this and stand here, at one wedding. */
export type IncidentCount = Pick<IncidentRow, "status" | "severity"> & {
  readonly projectId: string;
  readonly count: number;
};

/** An incident as it is written the first time. */
export type IncidentData = Omit<
  Prisma.IncidentUncheckedCreateInput,
  "projectId" | "createdBy" | "updates" | "photos"
>;
export type IncidentPatch = Omit<
  Prisma.IncidentUncheckedUpdateInput,
  "id" | "projectId" | "version" | "updates" | "photos"
>;
/** A line of it as it is written; who wrote it, null for the system. */
export type IncidentLineData = Omit<Prisma.IncidentUpdateUncheckedCreateInput, "incidentId">;

const STANDING = { deletedAt: null } as const;

/** Queries on `incidents` and `incident_updates`. The caller has shown that it reaches the wedding. */
@Injectable()
export class IncidentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every incident of the wedding, the newest first. */
  list(projectId: string): Promise<IncidentRow[]> {
    return this.prisma.incident.findMany({
      where: { projectId, ...STANDING },
      orderBy: [{ reportedAt: "desc" }, { id: "desc" }],
      select: INCIDENT,
    });
  }

  /** What the family may read of: what somebody showed them, until it is closed. */
  shown(projectId: string): Promise<Pick<IncidentRow, "id" | "title" | "status">[]> {
    return this.prisma.incident.findMany({
      where: { projectId, ...STANDING, clientVisible: true, status: { not: "closed" } },
      orderBy: [{ reportedAt: "desc" }, { id: "desc" }],
      select: { id: true, title: true, status: true },
    });
  }

  /** What these are called; one that is gone isn't there. */
  titles(projectId: string, ids: readonly string[]): Promise<{ id: string; title: string }[]> {
    return this.prisma.incident.findMany({
      where: { id: { in: [...ids] }, projectId, ...STANDING },
      select: { id: true, title: true },
    });
  }

  find({ projectId, incidentId }: IncidentAt, tx: Tx = this.prisma): Promise<IncidentRow | null> {
    const where = { id: incidentId, projectId, ...STANDING };
    return tx.incident.findFirst({ where, select: INCIDENT });
  }

  /** How many there are at some weddings, by how bad they are and how far. */
  async counts(projectIds: readonly string[]): Promise<IncidentCount[]> {
    const groups = await this.prisma.incident.groupBy({
      by: ["projectId", "status", "severity"],
      where: { projectId: { in: [...projectIds] }, ...STANDING },
      _count: { _all: true },
    });
    return groups.map(({ _count, ...of }) => ({ ...of, count: _count._all }));
  }

  count(projectId: string, tx: Tx): Promise<number> {
    return tx.incident.count({ where: { projectId, ...STANDING } });
  }

  async add(projectId: string, data: IncidentData, createdBy: string, tx: Tx): Promise<string> {
    const row = { projectId, ...data, createdBy };
    return (await tx.incident.create({ data: row, select: { id: true } })).id;
  }

  /** Changes one and counts its version up. The wedding is held, so nothing comes in between. */
  async update(id: string, patch: IncidentPatch, updatedBy: string | null, tx: Tx): Promise<void> {
    const data = { ...patch, updatedBy, version: { increment: 1 } };
    await tx.incident.update({ where: { id }, data });
  }

  async addLines(incidentId: string, lines: readonly IncidentLineData[], tx: Tx): Promise<void> {
    await tx.incidentUpdate.createMany({ data: lines.map((line) => ({ ...line, incidentId })) });
  }

  /** Those of open weddings that nobody was given within the minutes they have (D-411), the longest waiting first. */
  async waiting(
    now: Date,
    { criticalMinutes, highMinutes }: IncidentPolicy,
  ): Promise<IncidentAt[]> {
    const before = (minutes: number) => ({ lte: new Date(now.getTime() - minutes * MINUTE_MS) });
    const rows = await this.prisma.incident.findMany({
      where: {
        ...STANDING,
        status: "open",
        project: { deletedAt: null, status: { not: "closed" } },
        OR: [
          { severity: "critical", openSince: before(criticalMinutes) },
          { severity: "high", openSince: before(highMinutes) },
        ],
      },
      orderBy: { openSince: "asc" },
      select: { id: true, projectId: true },
    });
    return rows.map(({ id, projectId }) => ({ incidentId: id, projectId }));
  }
}

import { Injectable } from "@nestjs/common";
import type { ExternalVenueCreateRequest, ExternalVenueUpdateRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const VENUE_SELECT = {
  id: true,
  name: true,
  address: true,
  capacity: true,
  notes: true,
  contactName: true,
  contactPhone: true,
} as const satisfies Prisma.ExternalVenueSelect;

export type ExternalVenueRow = Prisma.ExternalVenueGetPayload<{ select: typeof VENUE_SELECT }>;

/** A wedding's venues outside its hotels (`external_venues`). Writes are inside the caller's transaction. */
@Injectable()
export class WeddingVenuesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The wedding's venues, by name. */
  list(projectId: string): Promise<ExternalVenueRow[]> {
    return this.prisma.externalVenue.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: VENUE_SELECT,
    });
  }

  find(
    projectId: string,
    id: string,
    tx: Prisma.TransactionClient,
  ): Promise<ExternalVenueRow | null> {
    return tx.externalVenue.findFirst({
      where: { id, projectId, deletedAt: null },
      select: VENUE_SELECT,
    });
  }

  create(
    projectId: string,
    venue: ExternalVenueCreateRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<ExternalVenueRow> {
    return tx.externalVenue.create({
      data: { ...venue, projectId, createdBy: actorId },
      select: VENUE_SELECT,
    });
  }

  update(
    id: string,
    patch: ExternalVenueUpdateRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<ExternalVenueRow> {
    return tx.externalVenue.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: VENUE_SELECT,
    });
  }

  /** False when it was taken off already, and nothing is written. */
  async remove(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const { count } = await tx.externalVenue.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date(), updatedBy: actorId },
    });
    return count === 1;
  }
}

import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma, ProjectHotelRole } from "../../generated/prisma/client.js";

/** A hotel's name and its place come through the row's own relation (D-063). */
const HOTEL_SELECT = {
  id: true,
  hotelRole: true,
  notes: true,
  hotel: { select: { id: true, name: true, destination: { select: { name: true } } } },
} as const satisfies Prisma.ProjectHotelSelect;

export type WeddingHotelRow = Prisma.ProjectHotelGetPayload<{ select: typeof HOTEL_SELECT }>;

const LOCKED_SELECT = {
  status: true,
  clientAccessUntil: true,
  archivedAt: true,
  primaryHotelId: true,
  destinationId: true,
  dateFrom: true,
  dateTo: true,
  datesTentative: true,
} as const satisfies Prisma.WeddingProjectSelect;

/** What a wedding itself says of where and when it is, held still while what hangs on it changes. */
export type LockedWedding = Prisma.WeddingProjectGetPayload<{ select: typeof LOCKED_SELECT }>;

/** A wedding's hotels (`project_hotels`). Writes are always inside the caller's transaction. */
@Injectable()
export class WeddingHotelsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The wedding's hotels, by name; the view puts the main one first. */
  list(projectId: string): Promise<WeddingHotelRow[]> {
    return this.prisma.projectHotel.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ hotel: { name: "asc" } }, { id: "asc" }],
      select: HOTEL_SELECT,
    });
  }

  /**
   * Holds the wedding until the transaction ends; `WeddingRecords.hold` is what a service asks. It leaves out
   * the row's key, so a family's answer, whose records name the wedding, does not wait for the change that is
   * waiting for that answer.
   */
  async lock(projectId: string, tx: Prisma.TransactionClient): Promise<LockedWedding> {
    await tx.$queryRaw`SELECT id FROM wedding_projects WHERE id = ${projectId}::uuid FOR NO KEY UPDATE`;
    return this.locked(projectId, tx);
  }

  /** The same against whoever locks it, and beside everybody else who shares it (`WeddingRecords.share`). */
  async share(projectId: string, tx: Prisma.TransactionClient): Promise<LockedWedding> {
    await tx.$queryRaw`SELECT id FROM wedding_projects WHERE id = ${projectId}::uuid FOR SHARE`;
    return this.locked(projectId, tx);
  }

  private locked(projectId: string, tx: Prisma.TransactionClient): Promise<LockedWedding> {
    return tx.weddingProject.findUniqueOrThrow({
      where: { id: projectId },
      select: LOCKED_SELECT,
    });
  }

  /** One of the wedding's hotels, by its place on it or by the hotel itself. */
  find(
    projectId: string,
    match: { readonly id: string } | { readonly hotelId: string },
    tx: Prisma.TransactionClient,
  ): Promise<WeddingHotelRow | null> {
    return tx.projectHotel.findFirst({
      where: { projectId, ...match, deletedAt: null },
      select: HOTEL_SELECT,
    });
  }

  /** Puts a hotel on the wedding; one that was taken off comes back as it is given now. */
  async put(
    place: {
      readonly projectId: string;
      readonly hotelId: string;
      readonly hotelRole: ProjectHotelRole;
      readonly notes: string | null;
      readonly actorId: string;
    },
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const { projectId, hotelId, actorId, ...given } = place;
    const { id } = await tx.projectHotel.upsert({
      where: { projectId_hotelId: { projectId, hotelId } },
      update: { ...given, deletedAt: null, updatedBy: actorId },
      create: { projectId, hotelId, ...given, createdBy: actorId },
      select: { id: true },
    });
    return id;
  }

  /** Leaves the wedding with no main hotel: the one it had stays on it, for more rooms. */
  async demoteMain(
    projectId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<WeddingHotelRow[]> {
    return tx.projectHotel.updateManyAndReturn({
      where: { projectId, hotelRole: "primary", deletedAt: null },
      data: { hotelRole: "overflow", updatedBy: actorId },
      select: HOTEL_SELECT,
    });
  }

  async update(
    id: string,
    patch: Pick<Prisma.ProjectHotelUncheckedUpdateInput, "hotelRole" | "notes" | "deletedAt">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.projectHotel.update({ where: { id }, data: { ...patch, updatedBy: actorId } });
  }
}

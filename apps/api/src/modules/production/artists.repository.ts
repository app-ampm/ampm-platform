import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** Everything of an act but what it is paid: that has a read of its own. */
const ARTIST = {
  id: true,
  functionId: true,
  performance: true,
  artistName: true,
  vendorAssignmentId: true,
  assignment: { select: { vendor: { select: { name: true } } } },
  startsAt: true,
  endsAt: true,
  status: true,
  hospitality: true,
  travel: true,
  version: true,
} as const satisfies Prisma.ArtistBookingSelect;

export type ArtistRow = Prisma.ArtistBookingGetPayload<{ select: typeof ARTIST }>;

const FEE = { id: true, feeInternal: true } as const satisfies Prisma.ArtistBookingSelect;
export type ArtistFeeRow = Prisma.ArtistBookingGetPayload<{ select: typeof FEE }>;

/** An act as it is written. */
export type ArtistData = Pick<
  Prisma.ArtistBookingUncheckedCreateInput,
  | "performance"
  | "artistName"
  | "vendorAssignmentId"
  | "startsAt"
  | "endsAt"
  | "hospitality"
  | "travel"
>;
export type ArtistPatch = Partial<ArtistData> &
  Pick<Prisma.ArtistBookingUncheckedUpdateInput, "status" | "feeInternal" | "deletedAt">;

const STANDING = { deletedAt: null } as const;

/** Queries on `artist_bookings`. The caller has shown that it reaches the wedding. */
@Injectable()
export class ArtistsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The wedding's acts by when they start; those with no time yet last. */
  list(projectId: string): Promise<ArtistRow[]> {
    return this.prisma.artistBooking.findMany({
      where: { projectId, ...STANDING },
      orderBy: [{ startsAt: { sort: "asc", nulls: "last" } }, { id: "asc" }],
      select: ARTIST,
    });
  }

  find(projectId: string, id: string, tx: Tx = this.prisma): Promise<ArtistRow | null> {
    return tx.artistBooking.findFirst({ where: { id, projectId, ...STANDING }, select: ARTIST });
  }

  count(functionId: string, tx: Tx): Promise<number> {
    return tx.artistBooking.count({ where: { functionId, ...STANDING } });
  }

  async add(
    at: { readonly projectId: string; readonly functionId: string },
    artist: ArtistData,
    createdBy: string,
    tx: Tx,
  ): Promise<string> {
    const data = { ...at, ...artist, createdBy };
    return (await tx.artistBooking.create({ data, select: { id: true } })).id;
  }

  /** Changes an act and counts its version up. The wedding is held, so nothing comes in between. */
  async update(id: string, patch: ArtistPatch, updatedBy: string, tx: Tx): Promise<void> {
    const data = { ...patch, updatedBy, version: { increment: 1 } };
    await tx.artistBooking.update({ where: { id }, data });
  }

  /** What each act is paid, of those that have it written down. */
  fees(projectId: string): Promise<ArtistFeeRow[]> {
    return this.prisma.artistBooking.findMany({
      where: { projectId, ...STANDING, feeInternal: { not: null } },
      orderBy: { id: "asc" },
      select: FEE,
    });
  }

  fee(projectId: string, id: string, tx: Tx): Promise<ArtistFeeRow | null> {
    return tx.artistBooking.findFirst({ where: { id, projectId, ...STANDING }, select: FEE });
  }

  /** How many acts each function has that are still to come and not off, after a large change (D-327). */
  async standing(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<{ readonly functionId: string; readonly count: number }[]> {
    const rows = await tx.artistBooking.groupBy({
      by: ["functionId"],
      where: {
        projectId,
        ...(functionId ? { functionId } : {}),
        ...STANDING,
        status: { notIn: ["performed", "cancelled"] },
        weddingFunction: { ...STANDING, status: { not: "cancelled" } },
      },
      _count: true,
    });
    return rows.map((row) => ({ functionId: row.functionId, count: row._count }));
  }
}

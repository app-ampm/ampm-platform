import { Injectable } from "@nestjs/common";
import type { VendorAvailabilityStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

const WINDOW_SELECT = {
  id: true,
  dateFrom: true,
  dateTo: true,
  status: true,
  source: true,
  note: true,
  verifiedAt: true,
  verifier: { select: { id: true, name: true } },
} as const satisfies Prisma.VendorAvailabilitySelect;

const DAYS_SELECT = {
  vendorId: true,
  dateFrom: true,
  dateTo: true,
  status: true,
  verifiedAt: true,
} as const satisfies Prisma.VendorAvailabilitySelect;

export type VendorWindowRow = Prisma.VendorAvailabilityGetPayload<{ select: typeof WINDOW_SELECT }>;
export type VendorDaysRow = Prisma.VendorAvailabilityGetPayload<{ select: typeof DAYS_SELECT }>;

/** A run of days as it is written: the days as the wire has them. */
export interface VendorWindowWrite {
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly status?: VendorAvailabilityStatus;
  readonly source?: string | null;
  readonly note?: string | null;
}

/** Who heard it from the vendor, and when. */
export interface Heard {
  readonly verifiedAt: Date;
  readonly verifiedBy: string;
}

/** The days as they are stored, where a write names them. */
const daysOf = ({ dateFrom, dateTo }: VendorWindowWrite) => ({
  ...(dateFrom === undefined ? {} : { dateFrom: storedDay(dateFrom) }),
  ...(dateTo === undefined ? {} : { dateTo: storedDay(dateTo) }),
});

/** What vendors said of their days (`vendor_availability`). Never deleted. */
@Injectable()
export class VendorAvailabilityRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A vendor's runs of days that end on `day` or after it, the soonest first. */
  listFrom(vendorId: string, day: Date): Promise<VendorWindowRow[]> {
    return this.prisma.vendorAvailability.findMany({
      where: { vendorId, dateTo: { gte: day }, deletedAt: null },
      orderBy: [{ dateFrom: "asc" }, { dateTo: "asc" }, { id: "asc" }],
      select: WINDOW_SELECT,
    });
  }

  /** Every run that touches the range, of these vendors. */
  over(vendorIds: readonly string[], from: string, to: string): Promise<VendorDaysRow[]> {
    return this.prisma.vendorAvailability.findMany({
      where: {
        vendorId: { in: [...vendorIds] },
        dateFrom: { lte: storedDay(to) },
        dateTo: { gte: storedDay(from) },
        deletedAt: null,
      },
      select: DAYS_SELECT,
    });
  }

  find(
    { vendorId, windowId }: { readonly vendorId: string; readonly windowId: string },
    tx: Prisma.TransactionClient,
  ): Promise<VendorWindowRow | null> {
    return tx.vendorAvailability.findFirst({
      where: { id: windowId, vendorId, deletedAt: null, vendor: { deletedAt: null } },
      select: WINDOW_SELECT,
    });
  }

  create(
    vendorId: string,
    { dateFrom, dateTo, ...said }: Required<VendorWindowWrite>,
    heard: Heard,
    tx: Prisma.TransactionClient,
  ): Promise<VendorWindowRow> {
    const days = { dateFrom: storedDay(dateFrom), dateTo: storedDay(dateTo) };
    return tx.vendorAvailability.create({
      data: { vendorId, ...said, ...days, ...heard, createdBy: heard.verifiedBy },
      select: WINDOW_SELECT,
    });
  }

  /** `heard` is null when the change is AMPM's own words, and not the vendor's. */
  update(
    id: string,
    change: VendorWindowWrite,
    heard: Heard | null,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<VendorWindowRow> {
    return tx.vendorAvailability.update({
      where: { id },
      data: { ...change, ...daysOf(change), ...(heard ?? {}), updatedBy: actorId },
      select: WINDOW_SELECT,
    });
  }
}

import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { REMOVAL_REQUEST_EVENTS } from "../hotel-info-request-removal.js";

/** The fewest digits a search must hold to be read as a mobile rather than a name. */
const PHONE_DIGITS_MIN = 4;

/** The request a contributor belongs to, as the tool names it. */
const REQUEST_SELECT = {
  id: true,
  reference: true,
  status: true,
  isTest: true,
  displayLabel: true,
  proposedName: true,
  hotel: { select: { name: true } },
} as const;

/** A contributor's own row, with their request. */
export const CONTRIBUTOR_SELECT = {
  id: true,
  requestId: true,
  fullName: true,
  designation: true,
  phone: true,
  codeEnteredAt: true,
  phoneVerifiedAt: true,
  codeDelivery: true,
  lastSeenAt: true,
  removedAt: true,
  maskedAt: true,
  events: REMOVAL_REQUEST_EVENTS,
  request: { select: REQUEST_SELECT },
} as const;

export type ContributorRow = Prisma.HotelInfoRequestPersonGetPayload<{
  select: typeof CONTRIBUTOR_SELECT;
}>;

/** The request's hotel as staff know it: the label, the catalogue's name, the name proposed, the reference. */
export function contributorHotelName(row: ContributorRow): string {
  const { request } = row;
  return request.displayLabel ?? request.hotel?.name ?? request.proposedName ?? request.reference;
}

/** A search's filter: any part of a name (case ignored), and any part of a mobile when it holds digits. */
export function contributorSearchWhere(q: string): Prisma.HotelInfoRequestPersonWhereInput {
  const digits = q.replace(/\D/g, "");
  const byName: Prisma.HotelInfoRequestPersonWhereInput = {
    fullName: { contains: q, mode: "insensitive" },
  };
  const either =
    digits.length >= PHONE_DIGITS_MIN ? [byName, { phone: { contains: digits } }] : [byName];
  return { deletedAt: null, OR: either };
}

/**
 * The reads and writes of the Super Admin's contributor tool (Slice 14c, D-201): hotel-form contributors
 * found by name or mobile, one with every row that holds their details, and the writes that correct or
 * mask them. Business rules (who, when, the audit) stay in the service.
 */
@Injectable()
export class HotelIntakeContributorsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Contributors matching a search, newest first, one more than the page to tell if another follows. */
  search(q: string, take: number, cursor: string | undefined): Promise<ContributorRow[]> {
    return this.prisma.hotelInfoRequestPerson.findMany({
      where: contributorSearchWhere(q),
      orderBy: { id: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: CONTRIBUTOR_SELECT,
    });
  }

  /** One contributor, or null when there is none (or it was deleted). */
  find(id: string, tx: Prisma.TransactionClient = this.prisma): Promise<ContributorRow | null> {
    return tx.hotelInfoRequestPerson.findFirst({
      where: { id, deletedAt: null },
      select: CONTRIBUTOR_SELECT,
    });
  }

  /** Locks a contributor's row, so a correction and a mask never cross. */
  async lock(id: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT id FROM hotel_info_request_people WHERE id = ${id}::uuid FOR UPDATE`;
  }

  /** What the export adds to the contributor's row: consents, codes, corrections and events. */
  async holdings(id: string) {
    const [consents, challenges, corrections, events] = await Promise.all([
      this.prisma.hotelInfoRequestConsent.findMany({
        where: { personId: id, deletedAt: null },
        orderBy: { recordedAt: "asc" },
      }),
      this.prisma.hotelInfoRequestChallenge.findMany({
        where: { personId: id, deletedAt: null },
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.hotelInfoRequestCorrection.findMany({
        where: { personId: id, deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true, message: true },
      }),
      this.prisma.hotelInfoRequestEvent.findMany({
        where: { actorPersonId: id, deletedAt: null },
        orderBy: { occurredAt: "asc" },
        select: { eventType: true, occurredAt: true },
      }),
    ]);
    return { consents, challenges, corrections, events };
  }

  /** Whether another live person of the request already holds this mobile. */
  async phoneTaken(
    requestId: string,
    phone: string,
    exceptId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const found = await tx.hotelInfoRequestPerson.count({
      where: { requestId, phone, id: { not: exceptId }, removedAt: null, deletedAt: null },
    });
    return found > 0;
  }

  /** Writes a correction. */
  async correct(
    id: string,
    data: { fullName?: string; designation?: string; phone?: string },
    by: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.hotelInfoRequestPerson.update({
      where: { id },
      data: { ...data, updatedBy: by },
      select: { id: true },
    });
  }
}

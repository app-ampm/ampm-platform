import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** What makes a destination public (PUB-04): marked for the site by the team, active, not deleted. */
const PUBLIC_DESTINATION = {
  publicVisible: true,
  status: "active",
  deletedAt: null,
} as const satisfies Prisma.DestinationWhereInput;

const CARD_SELECT = {
  slug: true,
  name: true,
  region: true,
  state: true,
  description: true,
} as const satisfies Prisma.DestinationSelect;

const PAGE_SELECT = {
  ...CARD_SELECT,
  id: true,
  bestSeason: true,
  gettingThere: true,
} as const satisfies Prisma.DestinationSelect;

export type PublicDestinationCardRow = Prisma.DestinationGetPayload<{ select: typeof CARD_SELECT }>;
export type PublicDestinationPageRow = Prisma.DestinationGetPayload<{ select: typeof PAGE_SELECT }>;

/** A showcase hotel's id (for its cover, never sent) and its name. */
export interface PublicShowcaseHotelRow {
  readonly id: string;
  readonly name: string;
}

/**
 * The public website's reads of Module C (PUB-04, D-241): only destinations the team marks public, and at
 * one of them only the active hotels marked `public_showcase`, as their name. No other hotel column is
 * selected, so no rate, room, contact or internal field can leave through here.
 */
@Injectable()
export class PublicDestinationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  listPublic(): Promise<PublicDestinationCardRow[]> {
    return this.prisma.destination.findMany({
      where: PUBLIC_DESTINATION,
      orderBy: { name: "asc" },
      select: CARD_SELECT,
    });
  }

  findPublicBySlug(slug: string): Promise<PublicDestinationPageRow | null> {
    return this.prisma.destination.findFirst({
      where: { ...PUBLIC_DESTINATION, slug },
      select: PAGE_SELECT,
    });
  }

  showcaseHotels(destinationId: string): Promise<PublicShowcaseHotelRow[]> {
    return this.prisma.hotel.findMany({
      where: { destinationId, publicShowcase: true, status: "active", deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
  }
}

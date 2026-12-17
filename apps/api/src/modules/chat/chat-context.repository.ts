import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

/** How many of the account's latest hotel enquiries the client panel lists. */
export const CONTEXT_ENQUIRIES = 5;

/**
 * Read-only look-ups for the console's client panel (TW-98, D-223): the account a conversation belongs
 * to, its latest subscription and enquiries, and the hotel named on the conversation. Names, states and
 * dates only, never amounts, contacts or internal notes; the panel is reached only through the
 * conversation, whose reach the service checks first.
 */
@Injectable()
export class ChatContextRepository {
  constructor(private readonly prisma: PrismaService) {}

  account(accountId: string) {
    return this.prisma.clientAccount.findFirst({
      where: { id: accountId, deletedAt: null },
      select: { id: true, name: true, status: true },
    });
  }

  latestSubscription(accountId: string) {
    return this.prisma.subscription.findFirst({
      where: { accountId, deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { status: true, endsAt: true, plan: { select: { name: true } } },
    });
  }

  latestEnquiries(accountId: string) {
    return this.prisma.hotelEnquiry.findMany({
      where: { accountId, deletedAt: null, status: { not: "draft" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: CONTEXT_ENQUIRIES,
      select: { id: true, hotelId: true, status: true, dateFrom: true, dateTo: true },
    });
  }

  /** The names of these hotels, by id (deleted ones included: an old enquiry still names its hotel). */
  async hotelNames(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const hotels = await this.prisma.hotel.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, name: true },
    });
    return new Map(hotels.map((hotel) => [hotel.id, hotel.name]));
  }
}

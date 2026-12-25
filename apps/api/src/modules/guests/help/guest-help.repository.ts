import { Injectable } from "@nestjs/common";
import type { GuestHelpCounts, GuestHelpQuery, GuestHelpView } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const HELP_ROW = {
  id: true,
  requestType: true,
  status: true,
  claimedName: true,
  claimedPhone: true,
  message: true,
  answerBy: true,
  timesAsked: true,
  resolvedAt: true,
  resolutionText: true,
  createdAt: true,
  link: { select: { linkScope: true, side: true } },
  assignee: { select: { id: true, name: true } },
  household: {
    select: {
      id: true,
      name: true,
      // Its main contact, who is the one to answer.
      guests: {
        where: { isGroupPrimary: true, deletedAt: null },
        select: {
          firstName: true,
          lastName: true,
          phone: true,
          whatsappNumber: true,
          email: true,
        },
      },
    },
  },
} as const satisfies Prisma.GuestSupportRequestSelect;

export type HelpRow = Prisma.GuestSupportRequestGetPayload<{ select: typeof HELP_ROW }>;

const LIKE_ROW = {
  firstName: true,
  lastName: true,
  phone: true,
  whatsappNumber: true,
  household: {
    select: {
      id: true,
      name: true,
      side: true,
      _count: { select: { guests: { where: { deletedAt: null } } } },
    },
  },
} as const satisfies Prisma.GuestSelect;

export type LikeRow = Prisma.GuestGetPayload<{ select: typeof LIKE_ROW }>;

/** How one is settled. A claim loses its household when it is closed, and what a household asks keeps it. */
export type Settlement =
  | { readonly status: "resolved"; readonly familyGroupId: string }
  | { readonly status: "resolved"; readonly resolutionText: string | null }
  | {
      readonly status: "closed";
      readonly resolutionText: string;
      readonly familyGroupId?: null;
    };

/** Enough for a page of calls; the team looks further in the list itself. */
const LIKE_MAX = 500;

/** Which rows each view of the list has; `yours` are the open ones this person has. */
const inView = (view: GuestHelpView, readerId: string): Prisma.GuestSupportRequestWhereInput => {
  if (view === "settled") return { status: { not: "open" } };
  return { status: "open", ...(view === "yours" && { assignedUserId: readerId }) };
};

/** Queries on `guest_support_requests`. The caller has shown that it reaches the wedding they belong to. */
@Injectable()
export class GuestHelpRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** One page: the open ones first asked first, the settled ones the newest first. */
  async list(
    projectId: string,
    readerId: string,
    { view, kind, cursor, limit }: GuestHelpQuery,
  ): Promise<{ readonly rows: HelpRow[]; readonly nextCursor: string | null }> {
    const isOpen = view !== "settled";
    const after = cursor === undefined ? {} : { id: isOpen ? { gt: cursor } : { lt: cursor } };
    const kept = { projectId, deletedAt: null, ...(kind && { requestType: kind }) };
    const found = await this.prisma.guestSupportRequest.findMany({
      where: { AND: [kept, inView(view, readerId), after] },
      orderBy: { id: isOpen ? "asc" : "desc" },
      take: limit + 1,
      select: HELP_ROW,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  /** How many wait on a wedding, and how many of those this person has. */
  async counts(projectId: string, readerId: string): Promise<GuestHelpCounts> {
    const groups = await this.prisma.guestSupportRequest.groupBy({
      by: ["assignedUserId"],
      where: { projectId, deletedAt: null, status: "open" },
      _count: true,
    });
    const yours = groups.find(({ assignedUserId }) => assignedUserId === readerId);
    return {
      open: groups.reduce((sum, { _count }) => sum + _count, 0),
      yours: yours?._count ?? 0,
    };
  }

  find(projectId: string, id: string, tx: Tx = this.prisma): Promise<HelpRow | null> {
    return tx.guestSupportRequest.findFirst({
      where: { id, projectId, deletedAt: null },
      select: HELP_ROW,
    });
  }

  /** The guests with one of these numbers, or one of these first names. */
  like(
    projectId: string,
    phones: readonly string[],
    firstNames: readonly string[],
  ): Promise<LikeRow[]> {
    const among = { in: [...phones] };
    return this.prisma.guest.findMany({
      where: {
        projectId,
        deletedAt: null,
        OR: [
          { phone: among },
          { whatsappNumber: among },
          { firstName: { in: [...firstNames], mode: "insensitive" } },
        ],
      },
      orderBy: [{ household: { name: "asc" } }, { id: "asc" }],
      take: LIKE_MAX,
      select: LIKE_ROW,
    });
  }

  /** Ends every session of a household that was not opened by its own link. */
  async endSharedSessions(familyGroupId: string, tx: Tx): Promise<void> {
    await tx.guestSession.updateMany({
      where: { familyGroupId, endedAt: null, link: { linkScope: { not: "household" } } },
      data: { endedAt: new Date() },
    });
  }

  /** Whose it is from now on. */
  async give(id: string, assignedUserId: string, actorId: string, tx: Tx): Promise<void> {
    const data = { assignedUserId, updatedBy: actorId };
    await tx.guestSupportRequest.update({ where: { id }, data, select: { id: true } });
  }

  async settle(id: string, how: Settlement, actorId: string, tx: Tx): Promise<HelpRow> {
    const by = { resolvedAt: new Date(), resolvedBy: actorId, updatedBy: actorId };
    const data = { ...how, ...by };
    return tx.guestSupportRequest.update({ where: { id }, data, select: HELP_ROW });
  }
}

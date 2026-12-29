import { Injectable } from "@nestjs/common";
import type { GuestLinkSide } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { hashGuestLink } from "../links/guest-link-secret.js";
import { OPENED_LINK, type OpenedLink } from "./rsvp-link-state.js";
import type { NamedHousehold } from "./rsvp-names.js";

/** A household somebody's number leads to, with what it can be asked for by. */
export interface FoundHousehold extends NamedHousehold {
  readonly id: string;
}

const NAMED = {
  id: true,
  name: true,
  guests: {
    where: { deletedAt: null },
    select: { salutation: true, firstName: true, lastName: true },
  },
} as const satisfies Prisma.FamilyGroupSelect;

/** The households a side's link reaches: those of the other side alone are out of it. */
const reachedBy = (side: GuestLinkSide | null): Prisma.FamilyGroupWhereInput =>
  side === null ? {} : { side: { not: side === "bride" ? "groom" : "bride" } };

/** What a guest's own page reads and finds (D-364): one wedding at a time, by the link it was opened with. */
@Injectable()
export class RsvpRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The link with this secret, or null. */
  byToken(token: string): Promise<OpenedLink | null> {
    return this.prisma.rsvpToken.findUnique({
      where: { tokenHash: hashGuestLink(token) },
      select: OPENED_LINK,
    });
  }

  /** Counts one opening of a link's page. */
  async opened(linkId: string): Promise<void> {
    await this.prisma.rsvpToken.update({
      where: { id: linkId },
      data: { accessCount: { increment: 1 }, lastAccessedAt: new Date() },
      select: { id: true },
    });
  }

  /** The households in reach of a side's link, or of the wedding's, with this number on anybody in them. */
  withPhone(
    projectId: string,
    side: GuestLinkSide | null,
    phone: string,
  ): Promise<FoundHousehold[]> {
    const hasIt = { deletedAt: null, OR: [{ phone }, { whatsappNumber: phone }] };
    return this.prisma.familyGroup.findMany({
      where: { projectId, deletedAt: null, ...reachedBy(side), guests: { some: hasIt } },
      select: NAMED,
    });
  }

  /** The email of whoever in this household has this number; null when AMPM has none. */
  async emailOf(familyGroupId: string, phone: string): Promise<string | null> {
    const hasIt = { deletedAt: null, OR: [{ phone }, { whatsappNumber: phone }] };
    const guest = await this.prisma.guest.findFirst({
      where: { familyGroupId, email: { not: null }, ...hasIt },
      orderBy: [{ isGroupPrimary: "desc" }, { id: "asc" }],
      select: { email: true },
    });
    return guest?.email ?? null;
  }

  /**
   * Whom the team said somebody with this number is (AC-10.12), with the name they gave, the latest first: of the
   * households in reach of the link, or by a call that came from this very link.
   */
  async confirmed(
    { id: rsvpTokenId, projectId }: Pick<OpenedLink, "id" | "projectId">,
    side: GuestLinkSide | null,
    claimedPhone: string,
  ): Promise<{ readonly claimedName: string; readonly householdId: string }[]> {
    const rows = await this.prisma.guestSupportRequest.findMany({
      where: {
        projectId,
        claimedPhone,
        status: "resolved",
        deletedAt: null,
        household: { is: { deletedAt: null } },
        OR: [{ rsvpTokenId }, { household: { is: reachedBy(side) } }],
      },
      orderBy: [{ resolvedAt: "desc" }, { id: "desc" }],
      select: { claimedName: true, familyGroupId: true },
    });
    return rows.flatMap(({ claimedName, familyGroupId }) =>
      claimedName === null || familyGroupId === null
        ? []
        : [{ claimedName, householdId: familyGroupId }],
    );
  }

  /** A household by its name and how many it is; null once it is off the list. */
  async size(id: string): Promise<{ readonly name: string; readonly guests: number } | null> {
    const row = await this.prisma.familyGroup.findFirst({
      where: { id, deletedAt: null },
      select: { name: true, _count: { select: { guests: { where: { deletedAt: null } } } } },
    });
    return row && { name: row.name, guests: row._count.guests };
  }
}

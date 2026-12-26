import { indiaDay, type RsvpContact, type RsvpLinkState, type RsvpWedding } from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { linkState } from "../links/guest-link-state.js";

/** What a guest's page needs of a link and its wedding. */
export const OPENED_LINK = {
  id: true,
  projectId: true,
  linkScope: true,
  side: true,
  familyGroupId: true,
  lastDay: true,
  revokedAt: true,
  deletedAt: true,
  household: { select: { deletedAt: true, language: true } },
  project: {
    select: {
      name: true,
      status: true,
      dateFrom: true,
      dateTo: true,
      archivedAt: true,
      deletedAt: true,
      destination: { select: { name: true } },
      primaryHotel: { select: { name: true, city: true } },
      guestSettings: {
        select: {
          replyBy: true,
          rsvpPhone: true,
          rsvpHours: true,
          asksTravel: true,
          asksRooms: true,
          asksIdentity: true,
        },
      },
    },
  },
} as const satisfies Prisma.RsvpTokenSelect;

export type OpenedLink = Prisma.RsvpTokenGetPayload<{ select: typeof OPENED_LINK }>;

/**
 * Where a link stands for whoever opens it: as the team reads it, and `over` once the wedding is closed. A household
 * taken off the list takes its link with it.
 *
 * @example
 * rsvpLinkState(await links.byToken(token), new Date()); // "open"
 */
export function rsvpLinkState(link: OpenedLink | null, now: Date): RsvpLinkState {
  if (link === null || link.deletedAt !== null || link.project.deletedAt !== null) return "unknown";
  const { household, project } = link;
  if (household !== null && household.deletedAt !== null) return "stopped";
  const state = linkState(link, project.dateTo, indiaDay(now));
  if (state === "stopped") return "stopped";
  return project.status === "closed" || project.archivedAt !== null ? "over" : state;
}

/** The wedding on a guest's page: what an invitation says of it, and nothing of its household or its plans. */
export function rsvpWeddingOf({ project }: Pick<OpenedLink, "project">): RsvpWedding {
  const { primaryHotel, destination, guestSettings } = project;
  return {
    name: project.name,
    dateFrom: isoDay(project.dateFrom),
    dateTo: isoDay(project.dateTo),
    hotel: primaryHotel?.name ?? null,
    city: primaryHotel?.city ?? destination?.name ?? null,
    replyBy: guestSettings?.replyBy ? isoDay(guestSettings.replyBy) : null,
    asksTravel: guestSettings?.asksTravel ?? false,
    asksRooms: guestSettings?.asksRooms ?? false,
  };
}

/** Whom the guests of this wedding ring; null until its team has written a number. */
export function rsvpContactOf({ project }: Pick<OpenedLink, "project">): RsvpContact | null {
  const { rsvpPhone, rsvpHours } = project.guestSettings ?? { rsvpPhone: null, rsvpHours: null };
  return rsvpPhone === null ? null : { phone: rsvpPhone, hours: rsvpHours };
}

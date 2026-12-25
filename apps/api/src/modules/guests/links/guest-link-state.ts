import type { GuestLinkState } from "@ampm/core";

import { isoDay, storedDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";

/** What a link's state is worked out from. */
export interface LinkDays {
  readonly lastDay: Date | null;
  readonly revokedAt: Date | null;
}

/** The last day a link opens: the one the team chose, but never after the wedding's own, wherever that has moved. */
export const opensUntil = ({ lastDay }: Pick<LinkDays, "lastDay">, weddingEnds: Date): string =>
  isoDay(lastDay !== null && lastDay < weddingEnds ? lastDay : weddingEnds);

/**
 * Where a link stands on a day in India; it still opens on its last.
 *
 * @example
 * linkState(link, wedding.dateTo, indiaDay(new Date())); // "expired"
 */
export function linkState(link: LinkDays, weddingEnds: Date, today: string): GuestLinkState {
  if (link.revokedAt !== null) return "stopped";
  return opensUntil(link, weddingEnds) < today ? "expired" : "open";
}

/** The links of one wedding that stand so, as a query; it says what `linkState` does, so change the two together. */
export function linksStanding(
  state: GuestLinkState,
  weddingEnds: Date,
  today: string,
): Prisma.RsvpTokenWhereInput {
  if (state === "stopped") return { revokedAt: { not: null } };
  if (isoDay(weddingEnds) < today) {
    return state === "open" ? { id: { in: [] } } : { revokedAt: null };
  }
  const day = storedDay(today);
  const open: Prisma.RsvpTokenWhereInput = { OR: [{ lastDay: null }, { lastDay: { gte: day } }] };
  return { revokedAt: null, ...(state === "open" ? open : { lastDay: { lt: day } }) };
}

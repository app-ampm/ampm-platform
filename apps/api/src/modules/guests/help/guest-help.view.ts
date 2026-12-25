import type { GuestHelpItem } from "@ampm/core";

import { comparable } from "../rsvp/rsvp-names.js";
import type { HelpRow, LikeRow } from "./guest-help.repository.js";

/** The most households offered beside one call. */
const MAYBE_MAX = 5;

/** The words of a name as people compare them. */
export const nameWords = (name: string): string[] => comparable(name).split(" ").filter(Boolean);

/** Whether a guest could be who asked: their number, or their first name and, when both give one, their last. */
function couldBe(guest: LikeRow, { claimedName, claimedPhone }: HelpRow): boolean {
  if (guest.phone === claimedPhone || guest.whatsappNumber === claimedPhone) return true;
  const typed = nameWords(claimedName);
  if (!nameWords(guest.firstName).every((word) => typed.includes(word))) return false;
  const last = nameWords(guest.lastName ?? "");
  return typed.length === 1 || last.length === 0 || last.some((word) => typed.includes(word));
}

/** A call for help as the team reads it, with the households it could be about. */
export function toGuestHelp(row: HelpRow, guests: readonly LikeRow[]): GuestHelpItem {
  const alike = row.status === "open" ? guests.filter((guest) => couldBe(guest, row)) : [];
  const maybe = [...new Map(alike.map(({ household }) => [household.id, household])).values()];
  const { side, linkScope } = row.link;
  return {
    id: row.id,
    kind: row.requestType,
    status: row.status,
    name: row.claimedName,
    phone: row.claimedPhone,
    link: { scope: linkScope, side: side === "bride" || side === "groom" ? side : null },
    maybe: maybe.slice(0, MAYBE_MAX),
    household: row.household,
    note: row.resolutionText,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    timesAsked: row.timesAsked,
    createdAt: row.createdAt.toISOString(),
  };
}

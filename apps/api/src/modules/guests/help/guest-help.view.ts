import type { GuestHelpItem } from "@ampm/core";

import { comparable } from "../rsvp/rsvp-names.js";
import type { HelpRow, LikeRow } from "./guest-help.repository.js";

/** Somebody the list does not know, or whose link has stopped: they say who they are, and the team whose they are. */
export interface Claim {
  readonly claimedName: string;
  readonly claimedPhone: string;
}

/** The claim in a call for help; null when a household that is known asks something. */
export const claimIn = ({
  claimedName,
  claimedPhone,
}: Pick<HelpRow, "claimedName" | "claimedPhone">): Claim | null =>
  claimedName === null || claimedPhone === null ? null : { claimedName, claimedPhone };

/** The most households offered beside one call. */
const MAYBE_MAX = 5;

/** The words of a name as people compare them. */
export const nameWords = (name: string): string[] => comparable(name).split(" ").filter(Boolean);

const hasNumber = ({ phone, whatsappNumber }: LikeRow, { claimedPhone }: Claim): boolean =>
  phone === claimedPhone || whatsappNumber === claimedPhone;

/** Whether a guest has the name somebody gave: their first and, when both give one, their last. */
function hasName(guest: LikeRow, { claimedName }: Claim): boolean {
  const typed = nameWords(claimedName);
  if (!nameWords(guest.firstName).every((word) => typed.includes(word))) return false;
  const last = nameWords(guest.lastName ?? "");
  return typed.length === 1 || last.length === 0 || last.some((word) => typed.includes(word));
}

/** The households somebody could be of, each once: those with their number first, then those with their name. */
function maybeOf(guests: readonly LikeRow[], claim: Claim): GuestHelpItem["maybe"] {
  const byNumber = guests.filter((guest) => hasNumber(guest, claim));
  const byName = guests.filter((guest) => hasName(guest, claim));
  const households = new Map<string, GuestHelpItem["maybe"][number]>();
  for (const guest of [...byNumber, ...byName]) {
    const { id, name, side, _count } = guest.household;
    if (households.has(id)) continue;
    const like = [guest.firstName, guest.lastName].filter(Boolean).join(" ");
    const isSame = hasNumber(guest, claim);
    households.set(id, { id, name, side, people: _count.guests, guest: like, hasNumber: isSame });
  }
  return [...households.values()].slice(0, MAYBE_MAX);
}

/** Whom the team answers in a household: its main contact, on the number they asked to be written to. */
function contactOf({
  household,
  answerBy,
}: HelpRow): Pick<GuestHelpItem, "name" | "phone" | "email"> {
  const [main] = household?.guests ?? [];
  const { firstName = household?.name ?? "", lastName = null } = main ?? {};
  const { phone = null, whatsappNumber = null, email = null } = main ?? {};
  return {
    name: [firstName, lastName].filter(Boolean).join(" "),
    phone: answerBy === "whatsapp" ? (whatsappNumber ?? phone) : (phone ?? whatsappNumber),
    email,
  };
}

/** A call for help as the team reads it, with the households it could be about. */
export function toGuestHelp(row: HelpRow, guests: readonly LikeRow[]): GuestHelpItem {
  const claim = claimIn(row);
  const { side, linkScope } = row.link;
  return {
    id: row.id,
    kind: row.requestType,
    status: row.status,
    ...(claim
      ? { name: claim.claimedName, phone: claim.claimedPhone, email: null }
      : contactOf(row)),
    message: row.message,
    answerBy: row.answerBy,
    link: { scope: linkScope, side: side === "bride" || side === "groom" ? side : null },
    maybe: claim && row.status === "open" ? maybeOf(guests, claim) : [],
    household: row.household && { id: row.household.id, name: row.household.name },
    takenBy: row.assignee,
    note: row.resolutionText,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    timesAsked: row.timesAsked,
    createdAt: row.createdAt.toISOString(),
  };
}

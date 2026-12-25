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

/** Whether a guest could be who asked: their number, or their first name and, when both give one, their last. */
function couldBe(guest: LikeRow, { claimedName, claimedPhone }: Claim): boolean {
  if (guest.phone === claimedPhone || guest.whatsappNumber === claimedPhone) return true;
  const typed = nameWords(claimedName);
  if (!nameWords(guest.firstName).every((word) => typed.includes(word))) return false;
  const last = nameWords(guest.lastName ?? "");
  return typed.length === 1 || last.length === 0 || last.some((word) => typed.includes(word));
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
  const alike =
    claim && row.status === "open" ? guests.filter((guest) => couldBe(guest, claim)) : [];
  const maybe = [...new Map(alike.map(({ household }) => [household.id, household])).values()];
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
    maybe: maybe.slice(0, MAYBE_MAX),
    household: row.household && { id: row.household.id, name: row.household.name },
    note: row.resolutionText,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    timesAsked: row.timesAsked,
    createdAt: row.createdAt.toISOString(),
  };
}

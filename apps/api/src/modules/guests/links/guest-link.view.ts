import type { GuestLink } from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import type { KeyRing } from "../../../identity/key-ring.js";
import { guestLinkUrl, madeLinkSecret } from "./guest-link-secret.js";
import { linkState, opensUntil } from "./guest-link-state.js";
import type { GuestLinkRow } from "./guest-links.repository.js";

/** What an address is worked out with. */
interface AddressOf {
  readonly keys: KeyRing;
  readonly siteUrl: string;
}

/** The address of a link that is not stopped; null too when the key it was made with is not at hand any more. */
function addressOf(link: GuestLinkRow, { keys, siteUrl }: AddressOf) {
  const secret = link.revokedAt === null ? madeLinkSecret(link, keys) : null;
  return secret && guestLinkUrl(siteUrl, secret);
}

/** A link as the wedding's team reads it on a day in India. */
export function toGuestLink(
  row: GuestLinkRow,
  weddingEnds: Date,
  today: string,
  address: AddressOf,
): GuestLink {
  return {
    id: row.id,
    scope: row.linkScope,
    side: row.side === "bride" || row.side === "groom" ? row.side : null,
    household: row.household,
    state: linkState(row, weddingEnds, today),
    url: addressOf(row, address),
    lastDay: row.lastDay && isoDay(row.lastDay),
    opensUntil: opensUntil(row, weddingEnds),
    timesOpened: row.accessCount,
    lastOpenedAt: row.lastAccessedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    stoppedAt: row.revokedAt?.toISOString() ?? null,
  };
}

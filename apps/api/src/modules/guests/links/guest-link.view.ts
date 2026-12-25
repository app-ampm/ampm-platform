import type { GuestLink } from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import { guestLinkSecret, guestLinkUrl, hashGuestLink } from "./guest-link-secret.js";
import { linkState, opensUntil } from "./guest-link-state.js";
import type { GuestLinkRow } from "./guest-links.repository.js";

/** What an address is worked out with. */
interface AddressOf {
  readonly key: Buffer;
  readonly siteUrl: string;
}

/** The address of a link that is not stopped; null too when AMPM's key has changed since it was made. */
function addressOf({ id, tokenHash, revokedAt }: GuestLinkRow, { key, siteUrl }: AddressOf) {
  if (revokedAt !== null) return null;
  const secret = guestLinkSecret(id, key);
  return hashGuestLink(secret) === tokenHash ? guestLinkUrl(siteUrl, secret) : null;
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

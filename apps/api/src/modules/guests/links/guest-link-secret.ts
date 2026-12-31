import { createHash, createHmac } from "node:crypto";

import type { KeyRing } from "../../../identity/key-ring.js";

/*
 * A guest link's secret (D-364): `rvl_` and 32 bytes in base64url, worked out from the link's id with a key of AMPM's
 * own. The team can so be shown a link again whenever they send it, while the database holds its SHA-256 alone and
 * opens nothing by itself. The address carries it in the fragment (`#k=`), which no browser sends to a server.
 */

/** A guest link's prefix, which the secret scanners and the log redactor know. */
export const GUEST_LINK_PREFIX = "rvl_";

/**
 * The secret of a new link with this id.
 *
 * @example
 * const secret = guestLinkSecret(id, keys.guestLinks); // "rvl_…"; store `hashGuestLink(secret)`
 */
export const guestLinkSecret = (id: string, keys: KeyRing): string => secretWith(keys.current, id);

function secretWith(key: Buffer, id: string): string {
  const bytes = createHmac("sha256", key).update(`guest-link:${id}`).digest();
  return `${GUEST_LINK_PREFIX}${bytes.toString("base64url")}`;
}

/** A link as it is stored: what its secret is worked out from, and what that must come to. */
export interface StoredLink {
  readonly id: string;
  readonly tokenHash: string;
}

/**
 * The number of the key a link was made with: the one whose secret has the hash that is stored (D-480). Null when that
 * key is not at hand any more: the link still opens for whoever has it, and nobody can be shown it again.
 */
export function guestLinkKey({ id, tokenHash }: StoredLink, keys: KeyRing): number | null {
  const made = keys.all.find(({ key }) => hashGuestLink(secretWith(key, id)) === tokenHash);
  return made?.number ?? null;
}

/** The secret of a link that was made before; null when the key it was made with is not at hand any more. */
export function madeLinkSecret(link: StoredLink, keys: KeyRing): string | null {
  const number = guestLinkKey(link, keys);
  const key = number === null ? null : keys.keyOf(number);
  return key && secretWith(key, link.id);
}

/** What `rsvp_tokens.token_hash` holds of a secret: its SHA-256, hex. */
export const hashGuestLink = (secret: string): string =>
  createHash("sha256").update(secret, "utf8").digest("hex");

/**
 * The address a guest opens.
 *
 * @example
 * guestLinkUrl("https://site.ampmverse.com", secret); // "https://site.ampmverse.com/rsvp#k=rvl_…"
 */
export const guestLinkUrl = (siteUrl: string, secret: string): string =>
  `${siteUrl}/rsvp#k=${secret}`;

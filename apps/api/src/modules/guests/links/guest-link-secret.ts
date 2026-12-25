import { createHash, createHmac } from "node:crypto";

/*
 * A guest link's secret (D-364): `rvl_` and 32 bytes in base64url, worked out from the link's id with a key of AMPM's
 * own. The team can so be shown a link again whenever they send it, while the database holds its SHA-256 alone and
 * opens nothing by itself. The address carries it in the fragment (`#k=`), which no browser sends to a server.
 */

/** A guest link's prefix, which the secret scanners and the log redactor know. */
export const GUEST_LINK_PREFIX = "rvl_";

/**
 * The secret of the link with this id.
 *
 * @example
 * const secret = guestLinkSecret(id, keys.guestLinks); // "rvl_…"; store `hashGuestLink(secret)`
 */
export function guestLinkSecret(id: string, key: Buffer): string {
  const bytes = createHmac("sha256", key).update(`guest-link:${id}`).digest();
  return `${GUEST_LINK_PREFIX}${bytes.toString("base64url")}`;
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

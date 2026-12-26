import type { GuestAgeBand } from "@ampm/core";

import { fullName, type NamedGuest } from "./guest-name.js";

/** Somebody who may be rung. */
export interface Ringable extends NamedGuest {
  readonly ageBand: GuestAgeBand;
  readonly phone: string | null;
  readonly whatsappNumber: string | null;
}

const numberOf = ({ phone, whatsappNumber }: Ringable): string | null => phone ?? whatsappNumber;

/**
 * Whom of a home to ask for: the first adult who has a number, else the first of them. The main contact comes first in what
 * is given.
 *
 * @example
 * whomToRing(guests); // { to: "Kavya Iyer", phone: "+919820012345" }
 */
export function whomToRing(guests: readonly Ringable[]): {
  readonly to: string | null;
  readonly phone: string | null;
} {
  const adults = guests.filter(({ ageBand }) => ageBand === "adult");
  const who = adults.find((guest) => numberOf(guest) !== null) ?? adults[0] ?? guests[0];
  return who ? { to: fullName(who), phone: numberOf(who) } : { to: null, phone: null };
}

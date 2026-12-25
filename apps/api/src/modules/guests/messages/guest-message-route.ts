import type { GuestAgeBand, GuestMessageChannel, InvitationChannel } from "@ampm/core";

/*
 * How one household is reached, and who in it is written to (D-372, AC-28.3). WhatsApp goes through a provider only
 * where AMPM has one and the household said yes to it. Until then somebody of the team sends the ready message from
 * their own WhatsApp, as families do. What cannot go the way it was meant to goes another way the invitation allows,
 * and a household with neither a number nor an address is one the team is told of.
 */

/** Somebody of the household, the main contact first. */
export interface Reachable {
  readonly id: string;
  readonly ageBand: GuestAgeBand;
  readonly email: string | null;
  readonly phone: string | null;
  readonly whatsappNumber: string | null;
}

/** What decides the way, besides the household's people. */
export interface RouteAsk {
  /** How its batch is meant to go. */
  readonly channel: GuestMessageChannel;
  /** The ways its invitation may go at all. */
  readonly allowed: readonly InvitationChannel[];
  /** A provider takes this message on WhatsApp. */
  readonly isWhatsappLive: boolean;
  /** The household said yes to messages on WhatsApp. */
  readonly isOptedIn: boolean;
  /** The addresses AMPM no longer writes to, after a bounce or a complaint (D-213), in small letters. */
  readonly suppressed: ReadonlySet<string>;
}

export type Way = "email" | "whatsapp" | "by_hand";
export type Route = { readonly way: Way; readonly guestId: string } | { readonly way: null };

/** The ways to try, the best first. */
function waysFor({ channel, allowed, isWhatsappLive, isOptedIn }: RouteAsk): Way[] {
  const byProvider: Way[] = isWhatsappLive && isOptedIn ? ["whatsapp"] : [];
  const inOrder: Record<GuestMessageChannel, Way[]> = {
    email: ["email", ...byProvider, "by_hand"],
    whatsapp: isWhatsappLive ? [...byProvider, "email", "by_hand"] : ["by_hand", "email"],
  };
  return inOrder[channel].filter((way) => allowed.includes(way === "email" ? "email" : "whatsapp"));
}

/** The number a guest reads WhatsApp on. */
export const whatsappOf = ({
  whatsappNumber,
  phone,
}: Pick<Reachable, "whatsappNumber" | "phone">): string | null => whatsappNumber ?? phone;

/**
 * How a household is reached: the first way for which somebody of it has an address, a child never.
 *
 * @example
 * routeOf([{ …, phone: "+91 98…" }], { channel: "whatsapp", isWhatsappLive: false, … }); // by hand
 */
export function routeOf(people: readonly Reachable[], ask: RouteAsk): Route {
  const adults = people.filter(({ ageBand }) => ageBand === "adult");
  const hasAddress = (person: Reachable, way: Way): boolean =>
    way === "email"
      ? person.email !== null && !ask.suppressed.has(person.email.trim().toLowerCase())
      : whatsappOf(person) !== null;
  for (const way of waysFor(ask)) {
    const found = adults.find((person) => hasAddress(person, way));
    if (found) return { way, guestId: found.id };
  }
  return { way: null };
}

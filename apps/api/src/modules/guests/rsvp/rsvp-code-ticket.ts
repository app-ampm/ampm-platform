import { timingSafeEqual } from "node:crypto";

import { uuid } from "@ampm/core";
import { z } from "zod";

import type { SecretBox } from "../../../identity/secret-box.js";

/*
 * What a code sent to a guest is for. The page holds it, sealed, until the code is typed, and can neither read nor change
 * it. The household has a place of the same length when there is none, so that the ticket's size says nothing either.
 */

const NOBODY = "00000000-0000-0000-0000-000000000000";

const ticketShape = z.object({
  codeId: uuid,
  code: z.string().length(6),
  linkId: uuid,
  householdId: z.string().length(NOBODY.length),
  name: z.string(),
  phone: z.string(),
  endsAt: z.number(),
});

export interface RsvpTicket extends Omit<z.infer<typeof ticketShape>, "householdId"> {
  /** Null when nobody on the list is who they say. */
  readonly householdId: string | null;
}

/**
 * Seals a ticket for the page to hold.
 *
 * @example
 * openTicket(box, sealTicket(box, ticket)); // the same ticket
 */
export const sealTicket = (box: SecretBox, ticket: RsvpTicket): string =>
  box.seal(JSON.stringify({ ...ticket, householdId: ticket.householdId ?? NOBODY }));

/** The ticket a page sent back; null for anything AMPM did not seal. */
export function openTicket(box: SecretBox, sealed: string): RsvpTicket | null {
  try {
    const read = ticketShape.parse(JSON.parse(box.open(sealed)));
    return { ...read, householdId: read.householdId === NOBODY ? null : read.householdId };
  } catch {
    return null;
  }
}

/** Whether a typed code is the ticket's, compared in constant time. */
export function isTypedCode({ code }: Pick<RsvpTicket, "code">, typed: string): boolean {
  const [right, given] = [Buffer.from(code), Buffer.from(typed)];
  return right.length === given.length && timingSafeEqual(right, given);
}

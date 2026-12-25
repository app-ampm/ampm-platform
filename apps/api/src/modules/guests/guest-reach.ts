import type { Scope } from "@ampm/policy";

import { recordScope } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { listReach } from "../../policy/list-reach.js";
import type { Principal } from "../../policy/principal.types.js";

/* The rights on a guest (permission-matrix §5.10), and how far each reaches. */

export const GUESTS = "guests.family_groups_guests_standard";
/** SENSITIVE-GUEST: what a guest is allergic to, and what helps them get about. */
export const GUEST_NEEDS = "guests.guest_sensitive_fields";
/** RESTRICTED-NOTES: what only the team reads of a household or a guest. */
export const GUEST_NOTES = "guests.guest_internal_notes";
const ATTENDANCE = "guests.attendance";

/** A function guests can still come to. */
const STANDING = { deletedAt: null, status: { not: "cancelled" } } as const;

/**
 * The guests a grant reaches: those of every wedding, or of the weddings the person is on, and never a demo's.
 *
 * @example
 * prisma.guest.findMany({ where: { AND: [guestsInScope(principal, access.scope), { status: "draft" }] } });
 */
export function guestsInScope(principal: Principal, scope: Scope): Prisma.GuestWhereInput {
  const { where, isDemo, ownerId } = recordScope(principal, scope);
  return {
    ...where,
    ...(ownerId === undefined ? {} : { createdBy: ownerId }),
    project: { deletedAt: null, ...(isDemo === undefined ? {} : { isDemo }) },
  };
}

/**
 * The functions guests are invited to and what they answered, as far as this person reads them: null when they read
 * none. The right to them is one of its own, so a role that AMPM makes may have the guests without it.
 *
 * @example
 * const answers = answersInReach(principal); // RSVP team: those of their own weddings
 */
export function answersInReach(
  principal: Principal,
): Prisma.GuestFunctionAttendanceWhereInput | null {
  const scope = listReach(principal, `${ATTENDANCE}.read`);
  if (!scope) return null;
  return { ...recordScope(principal, scope).where, isInvited: true, weddingFunction: STANDING };
}

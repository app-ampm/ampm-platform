import { errors, type GuestCountsQuery } from "@ampm/core";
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
/** What a guest is asked to, and what they answered. */
export const ATTENDANCE = "guests.attendance";
/** Each reply as it was told, with who wrote it down. */
export const REPLIES = "guests.rsvp_responses";

/** The links guests answer from. */
export const LINKS = "guests.rsvp_tokens";
/** Whom the list does not know, and whose link has stopped. */
export const HELP = "guests.guest_support_requests";

/** Who is sent an invitation, and what became of it. */
export const MESSAGES = "guests.invitation_distribution";

/** A function guests can still come to. */
export const STANDING = { deletedAt: null, status: { not: "cancelled" } } as const;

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

/**
 * The answers this person reads, for a list narrowed by them. Asking about answers they may not read would tell them
 * those answers, so it is refused.
 */
export function answersFor(
  principal: Principal,
  { functionId, attendance }: Pick<GuestCountsQuery, "functionId" | "attendance">,
): ReturnType<typeof answersInReach> {
  const answers = answersInReach(principal);
  if (answers === null && (functionId !== undefined || attendance !== undefined)) {
    throw errors.forbidden("You cannot see what guests answered");
  }
  return answers;
}

/** Refuses (403) a list of guests by whether they come to someone who may not read both the guests and their answers. */
export function assertReadsWhoComes(principal: Principal): void {
  if (listReach(principal, `${GUESTS}.read`) === null || answersInReach(principal) === null) {
    throw errors.forbidden("You cannot see this wedding’s guests");
  }
}

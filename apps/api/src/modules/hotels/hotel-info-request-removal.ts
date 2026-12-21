/*
 * When a hotel's person asked AMPM to remove their details (D-190 §4): the request's `removal_requested`
 * event they wrote. Read by the staff review and the Super Admin's contributor tool, so both show who
 * asked until their details are cleared (D-279).
 */

/** The person's removal request, as a Prisma relation select on their `events`. */
export const REMOVAL_REQUEST_EVENTS = {
  where: { eventType: "removal_requested", deletedAt: null },
  orderBy: { occurredAt: "asc" },
  take: 1,
  select: { occurredAt: true },
} as const;

/** A person read with REMOVAL_REQUEST_EVENTS. */
export interface PersonWithRemovalRequest {
  readonly events: readonly { readonly occurredAt: Date }[];
}

/**
 * When the person asked for their details to be removed, or null when they never did.
 *
 * @example
 * removalRequestedAtOf({ events: [] }); // null
 */
export function removalRequestedAtOf(person: PersonWithRemovalRequest): string | null {
  return person.events[0]?.occurredAt.toISOString() ?? null;
}

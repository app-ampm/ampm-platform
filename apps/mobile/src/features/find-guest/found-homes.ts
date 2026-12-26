import type { GuestListItem } from "@ampm/core";

import { guestName } from "@/features/guests/guests.format";

/** A household that a search found, and who of it was found. */
export interface FoundHome {
  readonly household: GuestListItem["household"];
  readonly names: readonly string[];
}

/**
 * The guests that a search found, by their household, in the order they came.
 *
 * @example
 * foundHomes([rohan, meera, lata]); // [{ household: kapoors, names: ["Rohan Kapoor", "Meera Kapoor"] }, …]
 */
export function foundHomes(guests: readonly GuestListItem[]): readonly FoundHome[] {
  const homes = new Map(guests.map(({ household }) => [household.id, household]));
  return [...homes.values()].map((household) => ({
    household,
    names: guests.filter((guest) => guest.household.id === household.id).map(guestName),
  }));
}

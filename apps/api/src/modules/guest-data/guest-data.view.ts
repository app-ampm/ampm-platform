import type { FoundGuest } from "@ampm/core";

import { householdAfter, nextContact } from "../guests/after-erasure.js";
import { fullName } from "../guests/guest-name.js";
import type { FoundRow } from "./guest-data.repository.js";

/** What their household is once they are erased, and whom AMPM writes to then. */
export function afterErasing({ id, household, isGroupPrimary, deletedAt }: FoundRow): {
  readonly householdAfter: FoundGuest["householdAfter"];
  readonly nextContact: string | null;
} {
  const left = household.guests.filter((mate) => mate.id !== id);
  const next = isGroupPrimary && deletedAt === null ? nextContact(left) : null;
  return {
    householdAfter: householdAfter({ isOnList: household.deletedAt === null }, left),
    nextContact: next && fullName(next),
  };
}

export const toFoundGuest = (row: FoundRow): FoundGuest => ({
  id: row.id,
  name: fullName(row),
  wedding: { id: row.project.id, name: row.project.name },
  household: { id: row.household.id, name: row.household.name },
  reach: row.phone ?? row.whatsappNumber ?? row.email,
  isOnList: row.deletedAt === null,
  ...afterErasing(row),
});

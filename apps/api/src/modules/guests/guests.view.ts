import type { Guest, GuestListItem, Household } from "@ampm/core";

import type { HouseholdGuestRow, HouseholdRow, ListedGuestRow } from "./guest-rows.js";

/** What the list and the household's page both say of a guest; their answers only to who may read them. */
function shared(row: ListedGuestRow | HouseholdGuestRow, readsAnswers: boolean) {
  const { isGroupPrimary, attendance } = row;
  const invitedTo = attendance.map(({ functionId, status, weddingFunction }) => ({
    functionId,
    name: weddingFunction.name,
    kind: weddingFunction.functionType.typeKey,
    status,
  }));
  return {
    id: row.id,
    salutation: row.salutation,
    firstName: row.firstName,
    lastName: row.lastName,
    ageBand: row.ageBand,
    age: row.age,
    isPrimary: isGroupPrimary,
    phone: row.phone,
    whatsappNumber: row.whatsappNumber,
    email: row.email,
    dietaryPreference: row.dietaryPreference,
    status: row.status,
    source: row.source,
    ...(readsAnswers ? { invitedTo } : {}),
  };
}

export function toListedGuest(row: ListedGuestRow, readsAnswers: boolean): GuestListItem {
  const { _count, ...household } = row.household;
  return {
    ...shared(row, readsAnswers),
    projectId: row.projectId,
    household: { ...household, guests: _count.guests },
  };
}

function toGuest(row: HouseholdGuestRow, readsAnswers: boolean): Guest {
  return {
    ...shared(row, readsAnswers),
    relationToCouple: row.relationToCouple,
    city: row.city,
    country: row.country,
    specialRequests: row.specialRequests,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toHousehold(
  { whatsappOptInAt, ...row }: HouseholdRow,
  readsAnswers: boolean,
): Household {
  return {
    ...row,
    takesWhatsapp: whatsappOptInAt !== null,
    guests: row.guests.map((guest) => toGuest(guest, readsAnswers)),
    updatedAt: row.updatedAt.toISOString(),
  };
}

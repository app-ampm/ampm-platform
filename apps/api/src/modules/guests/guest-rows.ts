import type { Prisma } from "../../generated/prisma/client.js";
import type { answersInReach } from "./guest-reach.js";

/** Which answers a reader may see (`answersInReach`); null is none. */
export type Answers = ReturnType<typeof answersInReach>;

const NONE = { id: { in: [] } } satisfies Prisma.GuestFunctionAttendanceWhereInput;

/** What every reader of guests gets of one. The sensitive fields and the notes are never among them. */
const common = (answers: Answers) =>
  ({
    id: true,
    salutation: true,
    firstName: true,
    lastName: true,
    ageBand: true,
    age: true,
    isGroupPrimary: true,
    phone: true,
    whatsappNumber: true,
    email: true,
    dietaryPreference: true,
    status: true,
    source: true,
    attendance: {
      where: answers ?? NONE,
      orderBy: [
        { weddingFunction: { functionDate: "asc" } },
        { weddingFunction: { startTime: { sort: "asc", nulls: "last" } } },
        { functionId: "asc" },
      ],
      select: {
        functionId: true,
        status: true,
        weddingFunction: { select: { name: true, functionType: { select: { typeKey: true } } } },
      },
    },
  }) as const satisfies Prisma.GuestSelect;

/** A guest in the list, with their household. */
export const listedGuest = (answers: Answers) =>
  ({
    ...common(answers),
    projectId: true,
    household: {
      select: {
        id: true,
        name: true,
        side: true,
        tier: true,
      },
    },
  }) as const satisfies Prisma.GuestSelect;

/** A household with its people, the main contact first. */
export const wholeHousehold = (answers: Answers) =>
  ({
    id: true,
    projectId: true,
    name: true,
    side: true,
    tier: true,
    language: true,
    maxAdditionalGuests: true,
    whatsappOptInAt: true,
    invitedBy: { select: { id: true, name: true } },
    source: true,
    updatedAt: true,
    guests: {
      where: { deletedAt: null },
      orderBy: [{ isGroupPrimary: "desc" }, { createdAt: "asc" }, { id: "asc" }],
      select: {
        ...common(answers),
        relationToCouple: true,
        city: true,
        country: true,
        specialRequests: true,
        updatedAt: true,
      },
    },
  }) as const satisfies Prisma.FamilyGroupSelect;

type ListedRow = Prisma.GuestGetPayload<{ select: ReturnType<typeof listedGuest> }>;

/** With how many people their household has, counted for the page's households alone. */
export type ListedGuestRow = ListedRow & { readonly householdGuests: number };
export type HouseholdRow = Prisma.FamilyGroupGetPayload<{
  select: ReturnType<typeof wholeHousehold>;
}>;
export type HouseholdGuestRow = HouseholdRow["guests"][number];

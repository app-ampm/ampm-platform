import { Injectable } from "@nestjs/common";
import { rsvpSessionError, type AttendanceStatus, type RsvpHousehold } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { clockTime, isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { STANDING } from "../guest-reach.js";
import { rsvpContactOf, rsvpWeddingOf } from "./rsvp-link-state.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";
import { RsvpIdentity } from "./rsvp-identity.service.js";
import { RsvpWay } from "./rsvp-way.service.js";

const FUNCTION = {
  id: true,
  name: true,
  functionDate: true,
  startTime: true,
  functionType: { select: { typeKey: true } },
} as const satisfies Prisma.WeddingFunctionSelect;

type HouseholdRow = Prisma.FamilyGroupGetPayload<{ select: typeof OWN }>;
type FunctionRow = Prisma.WeddingFunctionGetPayload<{ select: typeof FUNCTION }>;

/** What a guest's page shows of its own household: names and the functions they are asked to, and no more. */
const OWN = {
  name: true,
  maxAdditionalGuests: true,
  whatsappOptInAt: true,
  replies: { where: { channel: "web", deletedAt: null }, select: { submittedAt: true } },
  guests: {
    where: { deletedAt: null },
    orderBy: [{ isGroupPrimary: "desc" }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      ageBand: true,
      dietaryPreference: true,
      isGroupPrimary: true,
      email: true,
      phone: true,
      whatsappNumber: true,
      source: true,
      attendance: {
        where: { deletedAt: null, isInvited: true, weddingFunction: STANDING },
        select: { status: true, weddingFunction: { select: FUNCTION } },
      },
    },
  },
} as const satisfies Prisma.FamilyGroupSelect;

/** What an answer is to the guest: "maybe" is a note of the team's, and to them not answered yet. */
const COMING: Readonly<Record<AttendanceStatus, boolean | null>> = {
  no_response: null,
  tentative: null,
  attending: true,
  not_attending: false,
};

/** Whether they said yes to WhatsApp; null when their main contact has no number to write to. */
function takesWhatsapp({ whatsappOptInAt, guests }: HouseholdRow): boolean | null {
  const main = guests.find(({ isGroupPrimary }) => isGroupPrimary);
  const hasNumber = Boolean(main?.whatsappNumber ?? main?.phone);
  return hasNumber ? whatsappOptInAt !== null : null;
}

/** The soonest first; one with no time comes after those of its day that have one. */
function bySoonest(one: FunctionRow, other: FunctionRow): number {
  const at = ({ functionDate, startTime, id }: FunctionRow): string =>
    `${isoDay(functionDate)} ${startTime ? clockTime(startTime) : "99:99"} ${id}`;
  return at(one).localeCompare(at(other));
}

/** What anybody of the household is asked to, each function once. */
function functionsOf({ guests }: HouseholdRow): RsvpHousehold["functions"] {
  const askedTo = guests.flatMap(({ attendance }) =>
    attendance.map(({ weddingFunction }) => weddingFunction),
  );
  return [...new Map(askedTo.map((asked) => [asked.id, asked])).values()]
    .sort(bySoonest)
    .map(({ id, name, functionDate, startTime, functionType }) => ({
      id,
      name,
      kind: functionType.typeKey,
      date: isoDay(functionDate),
      startTime: startTime && clockTime(startTime),
    }));
}

/** Its people, and what each said to the functions they are asked to, the soonest first. */
const peopleOf = ({ guests }: HouseholdRow): RsvpHousehold["guests"] =>
  guests.map(({ id, firstName, lastName, ageBand, dietaryPreference, attendance }) => ({
    ...{ id, firstName, lastName, ageBand, dietaryPreference },
    answers: attendance
      .toSorted((one, other) => bySoonest(one.weddingFunction, other.weddingFunction))
      .map(({ status, weddingFunction }) => ({
        functionId: weddingFunction.id,
        isComing: COMING[status],
      })),
  }));

/** A guest's own household (GR-02, GR-03, AC-10.6): the one their session was opened for, whatever they ask. */
@Injectable()
export class RsvpHouseholds {
  constructor(
    private readonly prisma: PrismaService,
    private readonly way: RsvpWay,
    private readonly identity: RsvpIdentity,
  ) {}

  async read(guest: GuestAtWork): Promise<RsvpHousehold> {
    const { householdId, projectId, link } = guest;
    const row = await this.prisma.familyGroup.findFirst({
      where: { id: householdId, projectId, deletedAt: null },
      select: OWN,
    });
    if (row === null) throw rsvpSessionError("household_gone");
    const added = row.guests.filter(({ source }) => source === "self_added").length;
    const guests = peopleOf(row);
    const sentAt = row.replies[0]?.submittedAt.toISOString() ?? null;
    return {
      name: row.name,
      guests,
      functions: functionsOf(row),
      mayAdd: Math.max(0, row.maxAdditionalGuests - added),
      canEmail: row.guests.some(({ isGroupPrimary, email }) => isGroupPrimary && email !== null),
      takesWhatsapp: takesWhatsapp(row),
      sentAt,
      ...(await this.way.read(guest)),
      identity: await this.identity.read(guest, guests, sentAt !== null),
      wedding: rsvpWeddingOf(link),
      contact: rsvpContactOf(link),
    };
  }
}

import { Injectable } from "@nestjs/common";
import { rsvpSessionError, type RsvpHousehold } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { clockTime, isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { STANDING } from "../guest-reach.js";
import { rsvpContactOf, rsvpWeddingOf } from "./rsvp-link-state.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";

const FUNCTION = {
  id: true,
  name: true,
  functionDate: true,
  startTime: true,
  functionType: { select: { typeKey: true } },
} as const satisfies Prisma.WeddingFunctionSelect;

type FunctionRow = Prisma.WeddingFunctionGetPayload<{ select: typeof FUNCTION }>;

/** What a guest's page shows of its own household: names and the functions they are asked to, and no more. */
const OWN = {
  name: true,
  maxAdditionalGuests: true,
  guests: {
    where: { deletedAt: null },
    orderBy: [{ isGroupPrimary: "desc" }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      ageBand: true,
      source: true,
      attendance: {
        where: { deletedAt: null, isInvited: true, weddingFunction: STANDING },
        select: { weddingFunction: { select: FUNCTION } },
      },
    },
  },
} as const satisfies Prisma.FamilyGroupSelect;

/** The soonest first; one with no time comes after those of its day that have one. */
function bySoonest(one: FunctionRow, other: FunctionRow): number {
  const at = ({ functionDate, startTime, id }: FunctionRow): string =>
    `${isoDay(functionDate)} ${startTime ? clockTime(startTime) : "99:99"} ${id}`;
  return at(one).localeCompare(at(other));
}

/** A guest's own household (GR-02, GR-03, AC-10.6): the one their session was opened for, whatever they ask. */
@Injectable()
export class RsvpHouseholds {
  constructor(private readonly prisma: PrismaService) {}

  async read({ householdId, projectId, link }: GuestAtWork): Promise<RsvpHousehold> {
    const row = await this.prisma.familyGroup.findFirst({
      where: { id: householdId, projectId, deletedAt: null },
      select: OWN,
    });
    if (row === null) throw rsvpSessionError("household_gone");
    const askedTo = row.guests.flatMap(({ attendance }) =>
      attendance.map(({ weddingFunction }) => weddingFunction),
    );
    const functions = [...new Map(askedTo.map((asked) => [asked.id, asked])).values()];
    const added = row.guests.filter(({ source }) => source === "self_added").length;
    return {
      name: row.name,
      guests: row.guests.map(({ id, firstName, lastName, ageBand, attendance }) => ({
        id,
        firstName,
        lastName,
        ageBand,
        functionIds: attendance.map(({ weddingFunction }) => weddingFunction.id),
      })),
      functions: functions
        .sort(bySoonest)
        .map(({ id, name, functionDate, startTime, functionType }) => ({
          id,
          name,
          kind: functionType.typeKey,
          date: isoDay(functionDate),
          startTime: startTime && clockTime(startTime),
        })),
      mayAdd: Math.max(0, row.maxAdditionalGuests - added),
      wedding: rsvpWeddingOf(link),
      contact: rsvpContactOf(link),
    };
  }
}

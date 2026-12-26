/*
 * The closed sister of Rhea's wedding (phase 4 slice 7c, D-432): Naina and Kabir's, two evenings at the same palace, over
 * for five weeks and closed, so that the team can show what a finished wedding looks like and what its family keeps. It has
 * a login of its own, and Rhea's stays with the one wedding. Synthetic throughout (data.md); keyed by its fixed ids and
 * made once, so re-seeding never undoes what was done with it since.
 */
import { addDays, endOfReading, indiaDay, indiaMoment, lastReadDay } from "@ampm/core";

import { storedDay, storedTime } from "../src/db/stored-times.js";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import { nextWeddingCode } from "../src/modules/projects/wedding-code.js";
import { seedClosedDay } from "./seed-closed-wedding-day.js";
import { seedClosedMoney } from "./seed-closed-wedding-money.js";
import { HOTEL_SLUG } from "./seed-consultancy-data.js";
import { joinWedding, type SeedWedding } from "./seed-wedding.js";

export const CLOSED_WEDDING_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a2";
const ACCOUNT_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000e1";
const CONTACT_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000e2";

/** How long ago its first day was, when the data is first seeded, and how many days later it was closed. */
const DAYS_AGO = 41;
const CLOSED_AFTER = 16;
/** What `wedding_day.closing` starts with. */
const READ_MONTHS = 12;

/** Those of the team its closing needed beside its own people. */
export interface ClosedWedding extends SeedWedding {
  readonly financeUserId: string;
  readonly adminUserId: string;
}

/** What each part of it is made from. */
export interface ClosedParts extends ClosedWedding {
  readonly accountId: string;
  readonly hotelId: string;
  /** Its functions by name. */
  readonly functionIds: ReadonlyMap<string, string>;
  /** A moment of India's, on the wedding's day `day` (the first is 0) or of another day counted from it. */
  readonly at: (day: number, time: string) => Date;
  /** The same as a stored day. */
  readonly on: (day: number) => Date;
}

const FUNCTIONS = [
  {
    ...{ type: "sangeet", name: "Sangeet", day: 0, from: "19:30", to: "23:30" },
    ...{ venue: "The Pichola Ballroom", theme: "Lanterns on the lake", guestEstimate: 160 },
    ...{ dressCode: "Festive, no black", live: "19:22", over: "23:51" },
  },
  {
    ...{ type: "ceremony", name: "Pheras", day: 1, from: "17:30", to: "20:30" },
    ...{ venue: "Courtyard Lawn", theme: "White and gold", guestEstimate: 180 },
    ...{ dressCode: null, live: "17:05", over: "20:44" },
  },
] as const;

/** Her account, its one contact, and the login it is read with. */
async function seedFamily(prisma: Prisma.TransactionClient, clientUserId: string): Promise<void> {
  const by = { createdBy: clientUserId };
  await prisma.clientAccount.create({
    data: {
      ...{ ...by, id: ACCOUNT_ID, name: "Naina & Partner", coupleNames: "Naina & Kabir" },
      ...{ status: "active", primaryContactUserId: clientUserId, weddingDetailsAt: new Date() },
      contacts: {
        create: {
          ...{ ...by, id: CONTACT_ID, name: "Naina Client", relation: "self" },
          ...{ email: "naina@example.com", isDecisionMaker: true, userId: clientUserId },
        },
      },
    },
  });
}

async function seedFunctions(
  prisma: Prisma.TransactionClient,
  { projectId, leadUserId: createdBy, hotelId, at, on }: Omit<ClosedParts, "functionIds">,
): Promise<ReadonlyMap<string, string>> {
  const ids = new Map<string, string>();
  for (const { type, name, day, from, to, venue, live, over, ...more } of FUNCTIONS) {
    const [kind, place] = await Promise.all([
      prisma.functionType.findUniqueOrThrow({ where: { typeKey: type }, select: { id: true } }),
      prisma.hotelVenue.findFirst({ where: { hotelId, name: venue, deletedAt: null } }),
    ]);
    const { id } = await prisma.weddingFunction.create({
      data: {
        ...{ ...more, projectId, createdBy, name, functionTypeId: kind.id, functionDate: on(day) },
        ...{ startTime: storedTime(from), endTime: storedTime(to), status: "confirmed" },
        ...(place ? { venueKind: "hotel_venue", hotelVenueId: place.id } : {}),
        ...{ readinessStatus: "completed", wentLiveAt: at(day, live), endedAt: at(day, over) },
      },
      select: { id: true },
    });
    ids.set(name, id);
  }
  return ids;
}

/** The team it had, and Naina as the bride's representative. */
async function seedMembers(
  prisma: Prisma.TransactionClient,
  wedding: ClosedWedding,
): Promise<void> {
  const { projectId, leadUserId, staffUserId, vendorsUserId, hotelUserId, guestsUserIds } = wedding;
  await joinWedding(prisma, projectId, leadUserId, { projectRole: "project_lead" });
  for (const staff of [staffUserId, vendorsUserId, hotelUserId, ...guestsUserIds]) {
    await joinWedding(prisma, projectId, staff, { projectRole: "staff" });
  }
  await joinWedding(prisma, projectId, wedding.clientUserId, {
    ...{ projectRole: "client_representative", clientSide: "bride" },
    ...{ canViewFinance: true, canApprove: true },
  });
}

/** Makes all of it, for a wedding that is not there yet. */
async function makeClosedWedding(
  prisma: Prisma.TransactionClient,
  wedding: ClosedWedding,
): Promise<void> {
  const { projectId: id, leadUserId, clientUserId } = wedding;
  const hotel = await prisma.hotel.findUnique({ where: { slug: HOTEL_SLUG } });
  if (!hotel) return;
  const first = addDays(indiaDay(new Date()), -DAYS_AGO);
  const on = (day: number) => storedDay(addDays(first, day));
  const at = (day: number, time: string) => indiaMoment(addDays(first, day), time);
  await seedFamily(prisma, clientUserId);
  const by = { createdBy: leadUserId };
  await prisma.weddingProject.create({
    data: {
      ...{ ...by, id, accountId: ACCOUNT_ID, code: await nextWeddingCode(prisma, new Date()) },
      ...{ name: "Naina & Kabir", status: "closed", closedAt: at(CLOSED_AFTER, "16:10") },
      ...{ dateFrom: on(0), dateTo: on(1), datesTentative: false },
      clientAccessUntil: endOfReading(lastReadDay(addDays(first, CLOSED_AFTER), READ_MONTHS)),
      ...{ destinationId: hotel.destinationId, primaryHotelId: hotel.id },
      ...{ guestEstimate: 180, guestEstimateConfirmed: true, projectLeadUserId: leadUserId },
      hotels: { create: { ...by, hotelId: hotel.id, hotelRole: "primary" } },
    },
  });
  await seedMembers(prisma, wedding);
  const place = { ...wedding, accountId: ACCOUNT_ID, hotelId: hotel.id, at, on };
  const parts = { ...place, functionIds: await seedFunctions(prisma, place) };
  await seedClosedDay(prisma, parts);
  await seedClosedMoney(prisma, parts);
}

/** Seeds it whole or not at all; run after the hotels, the vendors and Rhea's wedding, whose team it shares. */
export async function seedClosedWedding(
  prisma: PrismaClient,
  wedding: ClosedWedding,
): Promise<void> {
  const at = { where: { id: wedding.projectId }, select: { id: true } };
  if (await prisma.weddingProject.findUnique(at)) return;
  await prisma.$transaction((tx) => makeClosedWedding(tx, wedding), { timeout: 60_000 });
}

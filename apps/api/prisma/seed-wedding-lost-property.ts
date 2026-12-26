/*
 * What was found at Rhea's wedding (module M, phase 4, D-425): two things nobody has asked for, one that is kept for a
 * guest, one that went back and one the hotel has. Synthetic throughout, and made once.
 */
import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { LostItemStatus } from "../src/generated/prisma/enums.js";
import type { SeedWedding } from "./seed-wedding.js";

const DAY_MS = 24 * 60 * 60 * 1000;

interface Found {
  readonly what: string;
  readonly place: string;
  readonly at: "Mehendi" | "Haldi" | "Sangeet" | null;
  readonly daysAgo: number;
  readonly keptAt: string | null;
  readonly status: LostItemStatus;
  /** Whose it is: a guest by their first name, or somebody else by name. */
  readonly guest?: string;
  readonly name?: string;
  readonly outcome?: string;
}

const FOUND: readonly Found[] = [
  {
    ...{ what: "Gold earring with a pearl", place: "Under table 12", at: "Mehendi", daysAgo: 0 },
    ...{ keptAt: "Hospitality desk, box 2", status: "logged" },
  },
  {
    ...{ what: "Child’s blue sandal", place: "By the pool steps", at: null, daysAgo: 1 },
    ...{ keptAt: "Hospitality desk, box 1", status: "logged" },
  },
  {
    ...{ what: "Red silk shawl", place: "On a chair by the stage", at: "Haldi", daysAgo: 1 },
    ...{ keptAt: "With Hanna at the desk", status: "claimed", guest: "Meera" },
  },
  {
    ...{
      what: "Reading glasses in a brown case",
      place: "Breakfast terrace",
      at: null,
      daysAgo: 2,
    },
    ...{ keptAt: null, status: "returned", guest: "Savitri" },
  },
  {
    ...{ what: "Black umbrella", place: "Hotel lobby", at: null, daysAgo: 3, keptAt: null },
    ...{ status: "disposed", outcome: "Left with the hotel’s front desk, who keep it for a month" },
  },
];

function dayBefore(days: number): Date {
  const day = new Date(Date.now() - days * DAY_MS);
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

/** Seeds them; run after the wedding's functions and its guests. */
export async function seedWeddingLostProperty(
  prisma: PrismaClient,
  { projectId, leadUserId, guestsUserIds }: SeedWedding,
): Promise<void> {
  if ((await prisma.lostItem.count({ where: { projectId } })) > 0) return;
  const foundBy = guestsUserIds.at(-1) ?? leadUserId;
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, name: true },
  });
  const guests = await prisma.guest.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, firstName: true },
  });
  const isSettled = (status: LostItemStatus) => status === "returned" || status === "disposed";
  await prisma.lostItem.createMany({
    data: FOUND.map(({ at, daysAgo, guest, name, ...found }) => ({
      ...{ ...found, projectId, foundBy, createdBy: foundBy, foundOn: dayBefore(daysAgo) },
      functionId: functions.find((one) => one.name === at)?.id ?? null,
      ownerId: guests.find(({ firstName }) => firstName === guest)?.id ?? null,
      ownerName: name ?? null,
      settledAt: isSettled(found.status) ? new Date() : null,
    })),
  });
}

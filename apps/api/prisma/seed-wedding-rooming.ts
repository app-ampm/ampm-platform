/*
 * Who sleeps where at Rhea's wedding (module K, D-383): a family in a suite that is confirmed, a grandmother in a
 * step-free room of her own, two who no longer come and still have one, a room kept for the couple, and some that are
 * empty. Made once, so re-seeding never brings back a room that was changed or taken off.
 */
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedRoom {
  /** Which of the hotel's kinds it is, by name: the first sleeps two, the second three. */
  readonly kind: 0 | 1;
  readonly wing: string;
  readonly floor: string;
  readonly roomNumber: string;
  readonly more?: Partial<Prisma.RoomAllocationUncheckedCreateInput>;
  /** Who is in it, by first and last name. */
  readonly people?: readonly (readonly [string, string])[];
}

const LAKE = { wing: "Lake wing" } as const;
const GARDEN = { wing: "Garden wing", floor: "Ground floor", kind: 0 } as const;

const ROOMS: readonly SeedRoom[] = [
  {
    ...LAKE,
    floor: "Second floor",
    roomNumber: "211",
    kind: 1,
    more: { status: "confirmed" },
    people: [
      ["Rohan", "Kapoor"],
      ["Meera", "Kapoor"],
      ["Aarush", "Kapoor"],
    ],
  },
  { ...LAKE, floor: "Second floor", roomNumber: "212", kind: 1 },
  {
    ...LAKE,
    floor: "First floor",
    roomNumber: "111",
    kind: 0,
    more: { isStepFree: true },
    people: [["Savitri", "Kapoor"]],
  },
  {
    ...LAKE,
    floor: "First floor",
    roomNumber: "112",
    kind: 0,
    people: [
      ["Nikhil", "Joshi"],
      ["Tara", "Joshi"],
    ],
  },
  { ...LAKE, floor: "First floor", roomNumber: "114", kind: 0, more: { isStepFree: true } },
  { ...LAKE, floor: "Ground floor", roomNumber: "14", kind: 1, more: { keptFor: "the couple" } },
  { ...GARDEN, roomNumber: "G1" },
  { ...GARDEN, roomNumber: "G2" },
];

/** Seeds them once; run after the wedding's guests and the rooms its hotels hold. */
export async function seedWeddingRooming(
  prisma: PrismaClient,
  { projectId, guestsUserIds, leadUserId }: SeedWedding,
): Promise<void> {
  if ((await prisma.roomAllocation.count({ where: { projectId } })) > 0) return;
  const createdBy = guestsUserIds[0] ?? leadUserId;
  const held = await prisma.roomBlock.findMany({
    where: { projectId, deletedAt: null },
    orderBy: { category: { name: "asc" } },
    select: { hotelId: true, roomCategoryId: true, dateFrom: true, dateTo: true },
  });
  for (const { kind, people = [], more, ...place } of ROOMS) {
    const block = held[kind];
    if (!block) continue;
    const { hotelId, roomCategoryId, dateFrom: checkInDate, dateTo: checkOutDate } = block;
    const nights = { hotelId, roomCategoryId, checkInDate, checkOutDate };
    const by = { projectId, createdBy, allocatedBy: createdBy };
    const { id: roomAllocationId } = await prisma.roomAllocation.create({
      data: { ...by, ...nights, ...place, ...more },
      select: { id: true },
    });
    for (const [at, [firstName, lastName]] of people.entries()) {
      const where = { projectId, firstName, lastName, status: { not: "removed" } } as const;
      const guest = await prisma.guest.findFirst({ where, select: { id: true } });
      if (!guest) continue;
      const occupant = { roomAllocationId, guestId: guest.id, isPrimaryOccupant: at === 0 };
      await prisma.roomAllocationOccupant.create({ data: { projectId, createdBy, ...occupant } });
    }
  }
  const mehta = await prisma.familyGroup.findFirst({ where: { projectId, name: "Mehta" } });
  if (!mehta) return;
  const stay = { familyGroupId: mehta.id, needsRoom: "yes", wishes: "Happy to share" } as const;
  await prisma.householdStay.create({ data: { projectId, createdBy, ...stay } });
}

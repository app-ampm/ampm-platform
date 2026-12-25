/*
 * The rooms Rhea's hotels hold for her wedding (module K, D-382): two kinds at the main one, some of them given back
 * already, with a day soon by which the rest go back. Made once, so re-seeding never brings one back as it was.
 */
import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const dayOn = (day: Date, by: number): Date => new Date(day.getTime() + by * DAY_MS);

/** The two kinds they hold: one signed for with some given back, and one the hotel only keeps. */
function blocksOf([first, second]: readonly { readonly id: string }[]) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const signed = {
    roomsBlocked: 40,
    roomsReleased: 5,
    releaseDeadline: dayOn(today, 5),
    internalRateAmount: "9500.00",
    clientRateAmount: "11000.00",
    status: "contracted",
    internalNotes: "The hotel keeps the ground floor for grandparents.",
  } as const;
  const kept = { roomsBlocked: 12, status: "held" } as const;
  return [
    ...(first ? [{ roomCategoryId: first.id, ...signed }] : []),
    ...(second ? [{ roomCategoryId: second.id, ...kept }] : []),
  ];
}

/** Seeds them; run after the wedding's hotels and their kinds of room. */
export async function seedWeddingRooms(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, hotelUserId: createdBy } = wedding;
  if ((await prisma.roomBlock.count({ where: { projectId } })) > 0) return;
  const { dateFrom, dateTo } = await prisma.weddingProject.findUniqueOrThrow({
    where: { id: projectId },
    select: { dateFrom: true, dateTo: true },
  });
  const place = await prisma.projectHotel.findFirst({
    where: { projectId, deletedAt: null, hotelRole: "primary" },
    select: { hotelId: true },
  });
  if (!place) return;
  const kinds = await prisma.hotelRoomCategory.findMany({
    where: { hotelId: place.hotelId, deletedAt: null },
    orderBy: { name: "asc" },
    select: { id: true },
    take: 2,
  });
  const nights = { dateFrom: dayOn(dateFrom, -1), dateTo: dayOn(dateTo, 1) };
  const shared = { projectId, hotelId: place.hotelId, ...nights, createdBy };
  for (const block of blocksOf(kinds)) {
    await prisma.roomBlock.create({ data: { ...shared, ...block } });
  }
}

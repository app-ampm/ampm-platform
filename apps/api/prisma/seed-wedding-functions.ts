/*
 * The functions of Rhea's wedding (module F): four over its three days, one of them past midnight, and a
 * brunch that was cancelled, with a programme for the sangeet. Synthetic throughout (data.md). Made once, for a
 * wedding with no function at all, so re-seeding never brings back one that was changed or taken off.
 */
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import { storedTime } from "../src/db/stored-times.js";

const DAY_MS = 24 * 60 * 60 * 1000;

interface SeedFunction {
  readonly type: string;
  readonly name: string;
  /** Which day of the wedding, the first being 0. */
  readonly day: number;
  readonly from: string;
  readonly to: string;
  /** A venue by its name, in the wedding's hotels or on its own list; none is still to be settled. */
  readonly venue?: string;
  readonly more?: Partial<Prisma.WeddingFunctionUncheckedCreateInput>;
}

const FUNCTIONS: readonly SeedFunction[] = [
  {
    type: "mehendi",
    name: "Mehendi",
    day: 0,
    from: "15:00",
    to: "19:00",
    venue: "Ghat Side Lawn",
    more: { guestEstimate: 140, theme: "Marigold afternoon", status: "confirmed" },
  },
  {
    type: "haldi",
    name: "Haldi",
    day: 1,
    from: "10:00",
    to: "12:30",
    venue: "Courtyard Lawn",
    more: { guestEstimate: 90, dressCode: "Yellow, and clothes that may stain" },
  },
  {
    type: "sangeet",
    name: "Sangeet",
    day: 1,
    from: "19:30",
    to: "01:00",
    venue: "The Pichola Ballroom",
    more: {
      guestEstimate: 220,
      theme: "A night at the palace",
      dressCode: "Festive, no black",
      logisticsNotes: "The band loads in through the service gate from 15:00.",
      internalNotes: "The couple's dance is a surprise for the parents.",
    },
  },
  { type: "ceremony", name: "Pheras", day: 2, from: "17:30", to: "20:30" },
  {
    type: "brunch",
    name: "Farewell brunch",
    day: 2,
    from: "11:00",
    to: "13:00",
    more: { status: "cancelled", cancelledAt: new Date() },
  },
];

/** The sangeet's evening; the last line but one is the team's own. */
const SANGEET = [
  { from: "19:30", to: "20:15", title: "Guests arrive", clientVisible: true },
  { from: "20:15", to: "21:30", title: "Family performances", clientVisible: true },
  { from: "21:30", to: null, title: "Couple's dance", clientVisible: false },
  { from: "00:15", to: "01:00", title: "Last songs", clientVisible: true },
] as const;

/** Every place the wedding could hold a function, by its name. */
async function placesOf(prisma: PrismaClient, projectId: string) {
  const where = { deletedAt: null, hotel: { weddings: { some: { projectId, deletedAt: null } } } };
  const select = { id: true, name: true } as const;
  const inHotels = await prisma.hotelVenue.findMany({ where, select });
  const outside = await prisma.externalVenue.findMany({ where: { projectId }, select });
  return new Map<string, Pick<Prisma.WeddingFunctionUncheckedCreateInput, "venueKind">>([
    ...inHotels.map(
      ({ id, name }) => [name, { venueKind: "hotel_venue", hotelVenueId: id }] as const,
    ),
    ...outside.map(
      ({ id, name }) => [name, { venueKind: "external_venue", externalVenueId: id }] as const,
    ),
  ]);
}

/** Seeds the functions; run after the wedding, and the kinds come with their migration. */
export async function seedWeddingFunctions(
  prisma: PrismaClient,
  { projectId, leadUserId: createdBy }: { readonly projectId: string; readonly leadUserId: string },
): Promise<void> {
  if ((await prisma.weddingFunction.count({ where: { projectId } })) > 0) return;
  const { dateFrom } = await prisma.weddingProject.findUniqueOrThrow({
    where: { id: projectId },
    select: { dateFrom: true },
  });
  const places = await placesOf(prisma, projectId);
  const types = await prisma.functionType.findMany({ select: { id: true, typeKey: true } });
  const typeIds = new Map(types.map(({ id, typeKey }) => [typeKey, id]));
  for (const { type, name, day, from, to, venue, more } of FUNCTIONS) {
    const functionTypeId = typeIds.get(type);
    if (!functionTypeId) throw new Error(`there is no kind of function "${type}"`);
    const programme = type === "sangeet" ? SANGEET : [];
    await prisma.weddingFunction.create({
      data: {
        projectId,
        functionTypeId,
        name,
        functionDate: new Date(dateFrom.getTime() + day * DAY_MS),
        startTime: storedTime(from),
        endTime: storedTime(to),
        ...(venue ? places.get(venue) : {}),
        ...more,
        createdBy,
        programme: {
          create: programme.map((line) => ({
            startTime: storedTime(line.from),
            endTime: line.to === null ? null : storedTime(line.to),
            title: line.title,
            clientVisible: line.clientVisible,
            createdBy,
          })),
        },
      },
    });
  }
}

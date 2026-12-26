/*
 * The guests of the closed sample wedding (D-432): three households, who came and who could not, the rooms two of them had,
 * and one thing that was found and went back. Synthetic throughout.
 */
import type { Prisma } from "../src/generated/prisma/client.js";
import type { ClosedParts } from "./seed-closed-wedding.js";

type SeedGuest = Partial<Prisma.GuestUncheckedCreateInput> & { readonly firstName: string };

interface Household {
  readonly name: string;
  readonly side: "bride" | "groom";
  readonly tier: string;
  /** The room they had; none for those who live nearby or never came. */
  readonly room?: string;
  readonly guests: readonly [SeedGuest, ...SeedGuest[]];
  /** What they had said, and whether they then came. */
  readonly came: boolean;
}

const HOUSEHOLDS: readonly Household[] = [
  {
    ...{ name: "Bedi family", side: "bride", tier: "Family", room: "204", came: true },
    guests: [
      { firstName: "Harpreet", lastName: "Bedi", phone: "+911234567111", city: "Chandigarh" },
      { firstName: "Simran", lastName: "Bedi", dietaryPreference: "veg" },
      { firstName: "Veer", lastName: "Bedi", ageBand: "child", age: 6 },
    ],
  },
  {
    ...{ name: "Nair", side: "groom", tier: "Friends", room: "206", came: true },
    guests: [
      { firstName: "Anand", lastName: "Nair", phone: "+911234567112" },
      { firstName: "Divya", lastName: "Nair", dietaryPreference: "non_veg" },
    ],
  },
  {
    ...{ name: "Thomas", side: "groom", tier: "Friends", came: false },
    guests: [{ firstName: "George", lastName: "Thomas", email: "george.thomas@example.com" }],
  },
];

interface Made {
  readonly guestIds: readonly string[];
  readonly createdBy: string;
}

/** One household, what each of them had said of both evenings, and that they came. */
async function makeHousehold(
  prisma: Prisma.TransactionClient,
  { projectId, functionIds, at }: ClosedParts,
  { name, side, tier, guests, came }: Household,
  createdBy: string,
): Promise<string[]> {
  const by = { projectId, source: "client_list", createdBy } as const;
  const { id: familyGroupId } = await prisma.familyGroup.create({
    data: { ...by, name, side, tier },
    select: { id: true },
  });
  const ids: string[] = [];
  for (const [index, guest] of guests.entries()) {
    const { id: guestId } = await prisma.guest.create({
      data: { ...guest, ...by, familyGroupId, isGroupPrimary: index === 0 },
      select: { id: true },
    });
    ids.push(guestId);
    await prisma.guestFunctionAttendance.createMany({
      data: [...functionIds.values()].map((functionId) => ({
        ...{ projectId, guestId, functionId, responseSource: "ampm_call" as const, createdBy },
        ...{ respondedAt: at(-20, "11:00"), status: came ? "attending" : "not_attending" },
      })),
    });
  }
  return ids;
}

/** They came to both evenings, and went home the morning after. */
async function seedComings(
  prisma: Prisma.TransactionClient,
  { projectId, functionIds, at }: ClosedParts,
  { guestIds, createdBy: by }: Made,
): Promise<void> {
  const evenings = [
    [functionIds.get("Sangeet"), at(0, "19:52")],
    [functionIds.get("Pheras"), at(1, "17:26")],
  ] as const;
  await prisma.functionCheckIn.createMany({
    data: evenings.flatMap(([functionId, cameAt]) =>
      functionId
        ? guestIds.map((guestId) => inAt({ projectId, functionId, guestId }, cameAt, by))
        : [],
    ),
  });
  await prisma.guestDeparture.createMany({
    data: guestIds.map((guestId) => ({
      ...{ projectId, guestId, outcome: "left" as const, notedAt: at(2, "11:20"), notedBy: by },
    })),
  });
}

const inAt = (
  who: { readonly projectId: string; readonly functionId: string; readonly guestId: string },
  cameAt: Date,
  checkedInBy: string,
) => ({ ...who, cameAt, checkedInBy });

/** Two rooms the palace held for them, from the evening before to the morning after; answers their kind. */
async function seedHeld(
  prisma: Prisma.TransactionClient,
  { projectId, hotelId, hotelUserId: createdBy, on }: ClosedParts,
): Promise<string | null> {
  const kind = await prisma.hotelRoomCategory.findFirst({
    where: { hotelId, deletedAt: null, maxOccupancy: { gte: 3 } },
    orderBy: { name: "asc" },
    select: { id: true },
  });
  if (!kind) return null;
  const nights = { dateFrom: on(-1), dateTo: on(2), releaseDeadline: on(-20) };
  const held = { projectId, hotelId, roomCategoryId: kind.id, ...nights, createdBy };
  await prisma.roomBlock.create({ data: { ...held, roomsBlocked: 2, status: "contracted" } });
  return kind.id;
}

/** The room they slept in. */
async function seedRoom(
  prisma: Prisma.TransactionClient,
  { projectId, hotelId, at, on }: ClosedParts,
  { roomNumber, roomCategoryId }: { readonly roomNumber: string; readonly roomCategoryId: string },
  { guestIds, createdBy }: Made,
): Promise<void> {
  await prisma.roomAllocation.create({
    data: {
      ...{ projectId, hotelId, roomCategoryId, roomNumber, wing: "Lake wing" },
      ...{ floor: "Second floor", checkInDate: on(-1), checkOutDate: on(2) },
      ...{ status: "checked_out", checkedInAt: at(-1, "15:05"), checkedOutAt: at(2, "11:10") },
      ...{ allocatedBy: createdBy, createdBy },
      occupants: {
        create: guestIds.map((guestId, index) => ({
          ...{ guestId, isPrimaryOccupant: index === 0, createdBy },
        })),
      },
    },
  });
}

/** Seeds them; run after its functions. */
export async function seedClosedGuests(
  prisma: Prisma.TransactionClient,
  wedding: ClosedParts,
): Promise<void> {
  const { projectId, guestsUserIds, leadUserId, functionIds, at, on } = wedding;
  const createdBy = guestsUserIds.at(-1) ?? leadUserId;
  const roomCategoryId = await seedHeld(prisma, wedding);
  let owner: string | null = null;
  for (const household of HOUSEHOLDS) {
    const made = {
      guestIds: await makeHousehold(prisma, wedding, household, createdBy),
      createdBy,
    };
    if (!household.came) continue;
    await seedComings(prisma, wedding, made);
    const roomNumber = household.room;
    if (roomNumber && roomCategoryId) {
      await seedRoom(prisma, wedding, { roomNumber, roomCategoryId }, made);
    }
    owner ??= made.guestIds[1] ?? null;
  }
  await prisma.lostItem.create({
    data: {
      ...{ projectId, functionId: functionIds.get("Sangeet") ?? null, foundBy: createdBy },
      ...{ what: "Silver bracelet", place: "By the dance floor", foundOn: on(0) },
      ...{ status: "returned", ownerId: owner, settledAt: at(1, "09:30"), createdBy },
    },
  });
}

/*
 * The contracts of Rhea's wedding, and what AMPM has spent on it so far (module G, D-324): one sent to her, one
 * sent to her hotel, and one with the photographer still being written. Hers and the photographer's are signed with
 * their papers (seed-wedding-papers.ts). Synthetic throughout (data.md). Made once, for a wedding with no contract at all, so
 * re-seeding never undoes what was done with it since.
 */
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

/** Lines of the seeded budget (seed-wedding-budget.ts), by what they are for. */
const ROOMS = "Rooms for three nights";
const DINNER = "Sangeet dinner";
const CANOPY = "Marigold canopy";
const FILM = "Photography and film";

const SPENT = [
  { on: ROOMS, description: "First payment to hold the rooms", amount: 900_000, daysAgo: 21 },
  { on: ROOMS, description: "Second payment to the hotel", amount: 650_000, daysAgo: 6 },
  { on: CANOPY, description: "Advance to the florist", amount: 60_000, daysAgo: 3 },
] as const;

function daysAgo(days: number): Date {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() - days);
  return day;
}

/** The wedding's main hotel, with the enquiry about it that is still open. */
async function mainHotel(prisma: PrismaClient, projectId: string) {
  const hotel = await prisma.projectHotel.findFirst({
    where: { projectId, hotelRole: "primary", deletedAt: null },
    select: { hotelId: true },
  });
  if (!hotel) return null;
  const enquiry = await prisma.hotelEnquiry.findFirst({
    where: { ...hotel, projectId, status: { notIn: ["draft", "closed"] }, deletedAt: null },
    select: { id: true },
  });
  return { ...hotel, hotelEnquiryId: enquiry?.id ?? null };
}

type SeedContract = Omit<Prisma.ContractUncheckedCreateInput, "projectId" | "createdBy">;

/** Every contract, with the lines each pays for. */
async function contractsOf(
  prisma: PrismaClient,
  projectId: string,
): Promise<readonly (readonly [SeedContract, readonly string[]])[]> {
  const theirs: SeedContract = {
    partyType: "client",
    title: "Planning and running the wedding",
    amount: 2_400_000,
    status: "sent",
  };
  const photographer: SeedContract = {
    partyType: "vendor",
    vendorName: "Monsoon Frames",
    title: "Three days of photography and film",
    amount: 525_000,
  };
  const main = await mainHotel(prisma, projectId);
  const hotels: SeedContract[] = main
    ? [
        {
          ...main,
          partyType: "hotel",
          title: "Rooms and the sangeet dinner",
          amount: 4_510_000,
          status: "sent",
          internalNotes: "They hold the price until the end of the month.",
        },
      ]
    : [];
  return [
    [theirs, []],
    ...hotels.map((hotel) => [hotel, [ROOMS, DINNER]] as const),
    [photographer, [FILM]],
  ];
}

async function seedCosts(
  prisma: PrismaClient,
  { projectId, leadUserId: createdBy }: SeedWedding,
): Promise<void> {
  for (const { on, daysAgo: days, ...cost } of SPENT) {
    const line = await prisma.budgetLine.findFirst({
      where: { projectId, title: on, deletedAt: null },
      select: { id: true },
    });
    if (!line) continue;
    const incurredAt = daysAgo(days);
    const entry = { ...cost, projectId, budgetLineId: line.id, createdBy, incurredAt };
    await prisma.costEntry.create({ data: entry });
  }
}

/** Seeds them; run after the wedding's budget. */
export async function seedWeddingContracts(
  prisma: PrismaClient,
  wedding: SeedWedding,
): Promise<void> {
  const { projectId, leadUserId: createdBy } = wedding;
  if ((await prisma.contract.count({ where: { projectId } })) > 0) return;
  for (const [contract, titles] of await contractsOf(prisma, projectId)) {
    const { id } = await prisma.contract.create({ data: { ...contract, projectId, createdBy } });
    await prisma.budgetLine.updateMany({
      where: { projectId, title: { in: [...titles] }, contractId: null, deletedAt: null },
      data: { contractId: id },
    });
  }
  await seedCosts(prisma, wedding);
}

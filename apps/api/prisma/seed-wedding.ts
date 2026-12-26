/*
 * Rhea's wedding (module E, D-304), as the team would have created it from her account: in planning, at the
 * Lake Pavilion with one venue outside it, led by the project manager with the creative, the vendor coordinator, the
 * hotel team, the RSVP team and hospitality beside them, and Rhea as the bride's representative. Synthetic throughout (data.md); keyed by its fixed id, so re-seeding never makes a second.
 */
import type { PrismaClient, Prisma } from "../src/generated/prisma/client.js";
import { nextWeddingCode } from "../src/modules/projects/wedding-code.js";
import { HOTEL_SLUG, ID } from "./seed-consultancy-data.js";

/** How far ahead the wedding is when the data is first seeded, and how many days it lasts after the first. */
const DAYS_AHEAD = 120;
const DAYS_LONG = 2;

export interface SeedWedding {
  readonly projectId: string;
  readonly leadUserId: string;
  readonly staffUserId: string;
  /** Whoever looks after its vendors, and its hotel. */
  readonly vendorsUserId: string;
  readonly hotelUserId: string;
  /** Its RSVP team and Hospitality. */
  readonly guestsUserIds: readonly string[];
  readonly clientUserId: string;
}

function dayAhead(days: number): Date {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() + days);
  return day;
}

async function upsertWedding(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, leadUserId } = wedding;
  // Looked for first, not upserted: a code is drawn only for a wedding that is new.
  if (await prisma.weddingProject.findUnique({ where: { id: projectId }, select: { id: true } })) {
    return;
  }
  const hotel = await prisma.hotel.findUnique({
    where: { slug: HOTEL_SLUG },
    select: { id: true, destinationId: true },
  });
  await prisma.weddingProject.create({
    data: {
      id: projectId,
      code: await nextWeddingCode(prisma, new Date()),
      accountId: ID.account,
      name: "Rhea & Aarav",
      status: "planning",
      dateFrom: dayAhead(DAYS_AHEAD),
      dateTo: dayAhead(DAYS_AHEAD + DAYS_LONG),
      destinationId: hotel?.destinationId ?? null,
      primaryHotelId: hotel?.id ?? null,
      guestEstimate: 220,
      projectLeadUserId: leadUserId,
      createdBy: leadUserId,
      ...(hotel
        ? { hotels: { create: { hotelId: hotel.id, hotelRole: "primary", createdBy: leadUserId } } }
        : {}),
      externalVenues: {
        create: {
          name: "Ghat Side Lawn",
          address: "Lake road, Udaipur",
          capacity: 300,
          contactName: "Lawn office",
          contactPhone: "+912945550142",
          createdBy: leadUserId,
        },
      },
    },
  });
}

type SeedSeat = Pick<Prisma.ProjectMemberUncheckedCreateInput, "projectRole"> &
  Partial<Prisma.ProjectMemberUncheckedCreateInput>;

/** Seats somebody on a sample wedding, or puts them back on it. */
export async function joinWedding(
  prisma: Prisma.TransactionClient,
  projectId: string,
  userId: string,
  role: SeedSeat,
): Promise<void> {
  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId, userId } },
    update: { status: "active" },
    create: { ...role, projectId, userId, status: "active", acceptedAt: new Date() },
  });
}

/** Seeds the wedding and its members; run after Rhea's account and the hotels exist. */
export async function seedWedding(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  await upsertWedding(prisma, wedding);
  const { projectId, leadUserId, clientUserId } = wedding;
  const join = (userId: string, role: SeedSeat) => joinWedding(prisma, projectId, userId, role);
  await join(leadUserId, { projectRole: "project_lead" });
  const { staffUserId, vendorsUserId, hotelUserId, guestsUserIds } = wedding;
  for (const staff of [staffUserId, vendorsUserId, hotelUserId, ...guestsUserIds]) {
    await join(staff, { projectRole: "staff" });
  }
  await join(clientUserId, {
    projectRole: "client_representative",
    clientSide: "bride",
    canViewFinance: true,
    canApprove: true,
  });
}

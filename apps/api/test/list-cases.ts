import { randomUUID } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";

import type { PrismaService } from "../src/db/prisma.service.js";
import { PrismaClient } from "../src/generated/prisma/client.js";

/** One page of any list. */
export interface ListPage {
  readonly rows: readonly { readonly id: string }[];
  readonly nextCursor: string | null;
}

/** A list that is read in pages, and four rows of it. */
export interface ListCase {
  readonly name: string;
  /** Makes the row that stands at this place of the list, the first being 0, and gives its id. */
  readonly make: (place: number) => Promise<{ readonly id: string }>;
  /** Sorted by nothing but the ids, which say how old a row is: the cursor is the id, and its contract checks it. */
  readonly byId?: "oldest first" | "newest first";
  readonly read: (page: { limit: number; cursor?: string }) => Promise<ListPage>;
  /** Takes a row out of the list, as somebody else may between two pages. */
  readonly leave: (id: string) => Promise<unknown>;
}

/** What the made-up rows hang on. */
export interface ListGround {
  readonly prisma: PrismaService;
  /** In the names of everything a suite made, so that a search finds nothing else. */
  readonly tag: string;
  readonly userId: string;
  readonly accountId: string;
  readonly destinationId: string;
  readonly hotelId: string;
  readonly enquiryId: string;
  readonly projectId: string;
  readonly categoryId: string;
  readonly vendorId: string;
}

export const GONE = { deletedAt: new Date() };

/** A day of a year that no other test has rows in, and the days after it. */
export const day = (n: number): Date => new Date(Date.UTC(2095, 0, 1 + n));
/** The day of a place in a list that shows the newest first. */
export const newest = (place: number): Date => day(20 - place);
export const wedding = (n: number) => ({ dateFrom: day(n), dateTo: day(n + 2) });

/** The database, and one of each thing that the rows of a list point to. */
export async function listGround(): Promise<ListGround> {
  const connectionString = process.env["DATABASE_URL"];
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const prisma = client as unknown as PrismaService;
  const tag = `E2E-Lists-${randomUUID().slice(0, 8)}`;
  const { id: userId } = await prisma.user.findUniqueOrThrow({
    where: { identitySubject: "local:admin" },
    select: { id: true },
  });
  const { id: categoryId } = await prisma.vendorCategory.findFirstOrThrow({ select: { id: true } });
  const { id: accountId } = await prisma.clientAccount.create({ data: { name: `${tag} family` } });
  const { id: destinationId } = await prisma.destination.create({
    data: { name: tag, slug: tag.toLowerCase(), country: "India", status: "active" },
  });
  const { id: hotelId } = await prisma.hotel.create({
    data: { destinationId, name: `${tag} main`, slug: `${tag.toLowerCase()}-main` },
  });
  const { id: enquiryId } = await prisma.hotelEnquiry.create({
    data: { accountId, hotelId, requestedByUserId: userId, guestEstimate: 200, ...wedding(0) },
  });
  const { id: projectId } = await prisma.weddingProject.create({
    data: { code: tag, accountId, name: tag, projectLeadUserId: userId, ...wedding(0) },
  });
  const { id: vendorId } = await prisma.vendor.create({
    data: { name: `${tag} main`, primaryCategoryId: categoryId },
  });
  return {
    prisma,
    tag,
    userId,
    accountId,
    destinationId,
    hotelId,
    enquiryId,
    projectId,
    categoryId,
    vendorId,
  };
}

/** Removes what the suite made, the rows before what they hang on. */
export async function clearGround(ground: ListGround): Promise<void> {
  const { prisma, tag, enquiryId, accountId, destinationId, hotelId } = ground;
  const project = { account: { name: { startsWith: tag } } };
  const ofAccount = { account: { name: { startsWith: tag } } };
  await prisma.comment.deleteMany({ where: { entityId: enquiryId } });
  await prisma.mediaAsset.deleteMany({ where: { ownerId: hotelId } });
  await prisma.approval.deleteMany({ where: { project } });
  await prisma.clientRequest.deleteMany({ where: { project } });
  await prisma.invoice.deleteMany({ where: { project } });
  await prisma.paymentMilestone.deleteMany({ where: { project } });
  await prisma.vendorQuote.deleteMany({ where: { assignment: { project } } });
  await prisma.vendorAssignment.deleteMany({ where: { project } });
  await prisma.reconciliationItem.deleteMany({ where: { detectedAt: { lt: new Date(0) } } });
  await prisma.payment.deleteMany({ where: ofAccount });
  await prisma.subscription.deleteMany({ where: ofAccount });
  await prisma.serviceAgreement.deleteMany({ where: ofAccount });
  await prisma.savedHotel.deleteMany({ where: { accountId } });
  await prisma.bookingMilestone.deleteMany({ where: { enquiryId } });
  await prisma.siteVisit.deleteMany({ where: { enquiryId } });
  await prisma.hotelProposal.deleteMany({ where: { enquiryId } });
  await prisma.hotelEnquiry.deleteMany({ where: { accountId } });
  await prisma.hotelInfoRequestPerson.deleteMany({ where: { request: { hotelId } } });
  await prisma.hotelInfoRequest.deleteMany({ where: { hotelId } });
  await prisma.weddingProject.deleteMany({ where: project });
  await prisma.vendor.deleteMany({ where: { name: { startsWith: tag } } });
  await prisma.hotel.deleteMany({ where: { destinationId } });
  await prisma.destination.delete({ where: { id: destinationId } });
  await prisma.lead.deleteMany({ where: { name: { startsWith: tag } } });
  await prisma.clientAccount.deleteMany({ where: { name: { startsWith: tag } } });
  await prisma.$disconnect();
}

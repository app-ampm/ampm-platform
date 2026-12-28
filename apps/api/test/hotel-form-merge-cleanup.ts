import type { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";

/*
 * What a merge leaves (D-198), removed after an e2e suite before its requests and hotels go: the change
 * log and the channel confirmations, and on the suite's hotels the contacts, the verifications, the
 * documents, the rooms, venues and photos (D-200) the merge wrote and the rate cards a test priced them
 * with, with those records' audits and links.
 */

/** Removes the merge's records of the suite's requests and hotels. */
export async function removeMergeRecords(
  prisma: PrismaService,
  requestIds: readonly string[],
  hotelIds: readonly string[],
): Promise<void> {
  const requests = { requestId: { in: [...requestIds] } };
  const onHotels = { hotelId: { in: [...hotelIds] } };
  const owned = { ownerType: "hotel" as const, ownerId: { in: [...hotelIds] } };
  const contacts = await prisma.hotelContact.findMany({ where: onHotels, select: { id: true } });
  const checks = await prisma.hotelVerification.findMany({ where: onHotels, select: { id: true } });
  const documents = await prisma.document.findMany({ where: owned, select: { id: true } });
  const documentIds = documents.map((row) => row.id);
  const rooms = await prisma.hotelRoomCategory.findMany({ where: onHotels, select: { id: true } });
  const venues = await prisma.hotelVenue.findMany({ where: onHotels, select: { id: true } });
  const photos = await prisma.mediaAsset.findMany({ where: owned, select: { id: true } });
  const recordIds = [contacts, checks, documents, rooms, venues, photos]
    .flat()
    .map((row) => row.id);
  await prisma.hotelInfoRequestChange.deleteMany({ where: requests });
  await prisma.hotelInfoRequestChannelConfirmation.deleteMany({ where: requests });
  await removeAuditEvents(prisma, { where: { entityId: { in: recordIds } } });
  await prisma.hotelVerification.deleteMany({ where: onHotels });
  await prisma.hotelContact.deleteMany({ where: onHotels });
  await prisma.documentAccessLink.deleteMany({ where: { documentId: { in: documentIds } } });
  await prisma.document.deleteMany({ where: owned });
  await prisma.mediaAsset.deleteMany({ where: owned });
  await prisma.hotelRateItem.deleteMany({ where: { rateCard: onHotels } });
  await prisma.hotelRateCard.deleteMany({ where: onHotels });
  await prisma.hotelRoomCategory.deleteMany({ where: onHotels });
  await prisma.hotelVenue.deleteMany({ where: onHotels });
}

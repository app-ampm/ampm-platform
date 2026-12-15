import type { PrismaService } from "../src/db/prisma.service.js";

/*
 * What a merge leaves (D-198), removed after an e2e suite before its requests and hotels go: the change
 * log and the channel confirmations, and on the suite's hotels the contacts, the verifications and the
 * documents the merge wrote, with those records' audits and links.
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
  const recordIds = [contacts, checks, documents].flat().map((row) => row.id);
  await prisma.hotelInfoRequestChange.deleteMany({ where: requests });
  await prisma.hotelInfoRequestChannelConfirmation.deleteMany({ where: requests });
  await prisma.auditEvent.deleteMany({ where: { entityId: { in: recordIds } } });
  await prisma.hotelVerification.deleteMany({ where: onHotels });
  await prisma.hotelContact.deleteMany({ where: onHotels });
  await prisma.documentAccessLink.deleteMany({ where: { documentId: { in: documentIds } } });
  await prisma.document.deleteMany({ where: owned });
}

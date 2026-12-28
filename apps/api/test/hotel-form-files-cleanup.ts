import type { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";

/*
 * What the hotel form's files keep (D-197), removed after an e2e suite: the files, the documents and photos
 * kept for them, those records' links and audits.
 */

/** Removes the requests' files and every record kept for them, before their people go. */
export async function removeFormFiles(
  prisma: PrismaService,
  requestIds: readonly string[],
): Promise<void> {
  const ids = [...requestIds];
  const owned = { ownerType: "hotel_info_request" as const, ownerId: { in: ids } };
  const files = await prisma.hotelInfoRequestFile.findMany({
    where: { requestId: { in: ids } },
    select: { id: true },
  });
  const documents = await prisma.document.findMany({ where: owned, select: { id: true } });
  const photos = await prisma.mediaAsset.findMany({ where: owned, select: { id: true } });
  const documentIds = documents.map((row) => row.id);
  const links = await prisma.documentAccessLink.findMany({
    where: { documentId: { in: documentIds } },
    select: { id: true },
  });
  const recordIds = [files, documents, photos, links].flat().map((row) => row.id);
  await removeAuditEvents(prisma, { where: { entityId: { in: recordIds } } });
  await prisma.documentAccessLink.deleteMany({ where: { documentId: { in: documentIds } } });
  await prisma.document.deleteMany({ where: owned });
  await prisma.mediaAsset.deleteMany({ where: owned });
  await prisma.hotelInfoRequestFile.updateMany({
    where: { requestId: { in: ids } },
    data: { replacesFileId: null },
  });
  await prisma.hotelInfoRequestFile.deleteMany({ where: { requestId: { in: ids } } });
}

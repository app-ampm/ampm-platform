import type { PrismaService } from "../src/db/prisma.service.js";
import type { Prisma } from "../src/generated/prisma/client.js";

/**
 * Removes what these weddings did on the day and after it (phase 4): before the people it names, the functions and the
 * weddings themselves.
 */
export async function removeTestDay(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  await prisma.phoneChange.deleteMany({ where: { project } });
  await prisma.projectFinalAccount.deleteMany({ where: { project } });
  await prisma.weddingGallery.deleteMany({ where: { project } });
  await prisma.clientFeedback.deleteMany({ where: { project } });
  await prisma.weddingArchiving.deleteMany({ where: { project } });
  await prisma.functionCheckIn.deleteMany({ where: { weddingFunction: { project } } });
  await prisma.guestDeparture.deleteMany({ where: { guest: { project } } });
  const things = await prisma.lostItem.findMany({ where: { project }, select: { id: true } });
  const ofThings = { ownerType: "lost_item", ownerId: { in: things.map(({ id }) => id) } } as const;
  await prisma.mediaAsset.deleteMany({ where: ofThings });
  await prisma.lostItem.deleteMany({ where: { project } });
  await prisma.incidentUpdate.deleteMany({ where: { incident: { project } } });
  const photos = await prisma.incidentPhoto.findMany({ where: { incident: { project } } });
  await prisma.mediaAsset.deleteMany({ where: { id: { in: photos.map(({ id }) => id) } } });
  await prisma.incidentPhoto.deleteMany({ where: { incident: { project } } });
  await prisma.incident.deleteMany({ where: { project } });
  await prisma.staffAssignment.deleteMany({ where: { project } });
  await prisma.runOfShowVersion.deleteMany({ where: { project } });
  await prisma.runOfShowItem.deleteMany({ where: { project } });
  const acts = await prisma.artistBooking.findMany({ where: { project }, select: { id: true } });
  const functions = await prisma.weddingFunction.findMany({
    where: { project },
    select: { id: true },
  });
  const document: Prisma.DocumentWhereInput = {
    OR: [
      { ownerType: "artist_booking", ownerId: { in: acts.map(({ id }) => id) } },
      { ownerType: "run_of_show", ownerId: { in: functions.map(({ id }) => id) } },
    ],
  };
  await prisma.documentAccessLink.deleteMany({ where: { document } });
  await prisma.document.deleteMany({ where: document });
  await prisma.artistBooking.deleteMany({ where: { project } });
  await prisma.checklistItem.updateMany({
    where: { checklist: { project } },
    data: { doneWithItemId: null },
  });
  await prisma.productionItem.deleteMany({ where: { project } });
  await prisma.checklistItem.deleteMany({ where: { checklist: { project } } });
  await prisma.checklist.deleteMany({ where: { project } });
}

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
  await prisma.checklistItem.deleteMany({ where: { checklist: { project } } });
  await prisma.checklist.deleteMany({ where: { project } });
}

import { randomUUID } from "node:crypto";

import type { PrismaService } from "../src/db/prisma.service.js";

/** Rhea's seeded account (prisma/seed-consultancy-data.ts), the owner of a test wedding unless told otherwise. */
const SEED_ACCOUNT_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000d1";

/**
 * A wedding a suite can put people on: every membership names a real one (D-304). Led by the seeded
 * project manager, who is not put on its team. Remove it with `removeTestWeddings` once its members are gone.
 *
 * @example
 * const id = await makeTestWedding(prisma, { name: "E2E-Logins A" });
 */
export async function makeTestWedding(
  prisma: PrismaService,
  wedding: { readonly name: string; readonly id?: string; readonly accountId?: string },
): Promise<string> {
  const lead = await prisma.user.findUniqueOrThrow({
    where: { identitySubject: "local:pm" },
    select: { id: true },
  });
  const row = await prisma.weddingProject.create({
    data: {
      ...(wedding.id ? { id: wedding.id } : {}),
      code: `E2E-${randomUUID().slice(0, 18)}`,
      accountId: wedding.accountId ?? SEED_ACCOUNT_ID,
      name: wedding.name,
      dateFrom: new Date("2027-11-20T00:00:00.000Z"),
      dateTo: new Date("2027-11-22T00:00:00.000Z"),
      projectLeadUserId: lead.id,
    },
    select: { id: true },
  });
  return row.id;
}

/** Removes what the families of the test weddings whose name starts so were asked, with their answers. */
export async function removeTestApprovals(prisma: PrismaService, prefix: string): Promise<void> {
  const project = { name: { startsWith: prefix } };
  await prisma.approvalDecision.deleteMany({ where: { approval: { project } } });
  await prisma.approval.updateMany({ where: { project }, data: { supersededByApprovalId: null } });
  await prisma.approval.deleteMany({ where: { project } });
}

/** Removes the test weddings whose name starts so, with their members, functions, hotels and venues. */
export async function removeTestWeddings(prisma: PrismaService, prefix: string): Promise<void> {
  const project = { name: { startsWith: prefix } };
  await removeTestApprovals(prisma, prefix);
  await prisma.projectMember.deleteMany({ where: { project } });
  await prisma.functionProgrammeItem.deleteMany({ where: { weddingFunction: { project } } });
  await prisma.weddingFunction.deleteMany({ where: { project } });
  await prisma.projectHotel.deleteMany({ where: { project } });
  await prisma.externalVenue.deleteMany({ where: { project } });
  await prisma.weddingProject.deleteMany({ where: project });
}

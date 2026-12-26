import { randomUUID } from "node:crypto";

import type { PrismaService } from "../src/db/prisma.service.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import { removeTestDay } from "./wedding-day-fixtures.js";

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

/** Removes these contracts and their papers, once no line of a budget is on them. */
async function removeTestContracts(
  prisma: PrismaService,
  where: Prisma.ContractWhereInput,
): Promise<void> {
  const rows = await prisma.contract.findMany({ where, select: { id: true } });
  const ids = { in: rows.map(({ id }) => id) };
  const document = { ownerType: "contract", ownerId: ids } as const;
  await prisma.bookingMilestone.updateMany({
    where: { contractId: ids },
    data: { contractId: null },
  });
  await prisma.contract.deleteMany({ where: { id: ids } });
  await prisma.documentAccessLink.deleteMany({ where: { document } });
  await prisma.document.deleteMany({ where: document });
}

/** Removes these weddings' milestones, the invoices on both sides with their papers, and the money on them. */
async function removeTestPayments(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  const milestones = await prisma.paymentMilestone.findMany({
    where: { project },
    select: { id: true },
  });
  const invoices = await prisma.invoice.findMany({ where: { project }, select: { id: true } });
  const document = {
    ownerType: "invoice",
    ownerId: { in: invoices.map(({ id }) => id) },
  } as const;
  const about = { in: milestones.map(({ id }) => id) };
  await prisma.notification.deleteMany({
    where: { entityType: "payment_milestone", entityId: about },
  });
  await prisma.payment.deleteMany({ where: { project, refundOfPaymentId: { not: null } } });
  await prisma.payment.deleteMany({ where: { project } });
  await prisma.invoice.deleteMany({ where: { project } });
  await prisma.paymentMilestone.deleteMany({ where: { project } });
  await prisma.documentAccessLink.deleteMany({ where: { document } });
  await prisma.document.deleteMany({ where: document });
}

/** Removes what was noted of these weddings' large changes; the tasks given out for them stay, for their own clean-up. */
async function removeTestChanges(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  await prisma.task.updateMany({ where: { project }, data: { changeId: null } });
  await prisma.weddingChange.deleteMany({ where: { project } });
  const noCost = { budgetLineId: null, costAmount: null };
  await prisma.clientRequest.updateMany({ where: { project }, data: noCost });
}

/** Removes what these weddings' vendors asked and what their families were offered, with the files of both. */
async function removeTestVendorPrices(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  const [proposals, quotes] = await Promise.all([
    prisma.vendorProposal.findMany({ where: { assignment: { project } }, select: { id: true } }),
    prisma.vendorQuote.findMany({ where: { assignment: { project } }, select: { id: true } }),
  ]);
  const document = {
    ownerType: { in: ["vendor_proposal", "vendor_quote"] },
    ownerId: { in: [...proposals, ...quotes].map(({ id }) => id) },
  };
  await prisma.vendorProposal.deleteMany({ where: { assignment: { project } } });
  await prisma.vendorQuote.deleteMany({ where: { assignment: { project } } });
  await prisma.documentAccessLink.deleteMany({ where: { document } });
  await prisma.document.deleteMany({ where: document });
}

/**
 * Removes the budgets of the test weddings whose name starts so, with the menus priced from them, what was spent on
 * them, the contracts that pay for them, and what was invoiced and paid: before the approvals and functions they name.
 */
export async function removeTestBudgets(prisma: PrismaService, prefix: string): Promise<void> {
  const project = { name: { startsWith: prefix } };
  await removeTestChanges(prisma, project);
  await removeTestMenus(prisma, project);
  await removeTestVendorPrices(prisma, project);
  await prisma.costEntry.deleteMany({ where: { project } });
  await removeTestPayments(prisma, project);
  await prisma.budgetLineVersion.deleteMany({ where: { line: { project } } });
  await prisma.budgetLine.deleteMany({ where: { project } });
  await removeTestContracts(prisma, { project });
}

/** Removes what these weddings' guests were to be served: before the approvals, functions, vendors and lines it names. */
async function removeTestMenus(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  const menu = { project };
  await prisma.menuHeadcount.deleteMany({ where: menu });
  await prisma.menuItem.deleteMany({ where: { version: { menu } } });
  await prisma.menuVersion.deleteMany({ where: { menu } });
  await prisma.menu.deleteMany({ where: menu });
}

/** Removes what was designed for these weddings, with the pictures and the notes: before the approvals it names. */
async function removeTestDesigns(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  const design = { project };
  const rows = await prisma.designVersion.findMany({ where: { design }, select: { id: true } });
  const ids = { in: rows.map(({ id }) => id) };
  await prisma.mediaAsset.deleteMany({ where: { ownerType: "design_version", ownerId: ids } });
  await prisma.comment.deleteMany({ where: { entityType: "design_version", entityId: ids } });
  await prisma.designVersion.deleteMany({ where: { design } });
  await prisma.designItem.deleteMany({ where: design });
}

/** Removes what these weddings' guests were sent: before the invitations, the guests and the links it names. */
async function removeTestMessages(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  const rows = await prisma.invitationRecipient.findMany({
    where: { batch: { project } },
    select: { id: true },
  });
  const entityId = { in: rows.map(({ id }) => id) };
  await prisma.notification.deleteMany({ where: { entityType: "invitation_recipient", entityId } });
  await prisma.invitationRecipient.deleteMany({ where: { batch: { project } } });
  await prisma.invitationBatch.deleteMany({ where: { project } });
}

/** Removes what these weddings' guests were to be sent, with the pictures: before the designs and the approvals it names. */
async function removeTestInvitations(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  await removeTestMessages(prisma, project);
  const invitation = { project };
  const rows = await prisma.invitationVersion.findMany({
    where: { invitation },
    select: { id: true },
  });
  const ownerId = { in: rows.map(({ id }) => id) };
  await prisma.mediaAsset.deleteMany({ where: { ownerType: "invitation_version", ownerId } });
  await prisma.invitationVersion.deleteMany({ where: { invitation } });
  // A wedding may be reminded with one of them.
  await prisma.weddingGuestSettings.updateMany({
    where: { project },
    data: { reminderInvitationId: null, reminderHindiInvitationId: null },
  });
  await prisma.invitation.deleteMany({ where: invitation });
}

/** Removes what the families of the test weddings whose name starts so were asked, with their answers and the budgets that name them. */
export async function removeTestApprovals(prisma: PrismaService, prefix: string): Promise<void> {
  const project = { name: { startsWith: prefix } };
  await removeTestBudgets(prisma, prefix);
  await removeTestInvitations(prisma, project);
  await removeTestDesigns(prisma, project);
  await prisma.approvalDecision.deleteMany({ where: { approval: { project } } });
  await prisma.approval.updateMany({ where: { project }, data: { supersededByApprovalId: null } });
  await prisma.approval.deleteMany({ where: { project } });
}

/** Removes these tasks with all they hold, the names of their files among it. */
export async function removeTestTasks(
  prisma: PrismaService,
  where: Prisma.TaskWhereInput,
): Promise<void> {
  const rows = await prisma.task.findMany({ where, select: { id: true } });
  const ids = { in: rows.map(({ id }) => id) };
  const document = { ownerType: "task", ownerId: ids } as const;
  await prisma.notification.deleteMany({ where: { entityType: "task", entityId: ids } });
  await prisma.comment.deleteMany({ where: { entityType: "task", entityId: ids } });
  await prisma.documentAccessLink.deleteMany({ where: { document } });
  await prisma.document.deleteMany({ where: document });
  await prisma.taskDependency.deleteMany({
    where: { OR: [{ taskId: ids }, { dependsOnTaskId: ids }] },
  });
  await prisma.taskStep.deleteMany({ where: { taskId: ids } });
  await prisma.task.deleteMany({ where: { id: ids } });
}

/** Removes these requests of families, with what was said and told about them. */
export async function removeTestRequests(
  prisma: PrismaService,
  where: Prisma.ClientRequestWhereInput,
): Promise<void> {
  const rows = await prisma.clientRequest.findMany({ where, select: { id: true } });
  const ids = { in: rows.map(({ id }) => id) };
  const about = { where: { entityType: "client_request", entityId: ids } } as const;
  await prisma.notification.deleteMany(about);
  await prisma.comment.deleteMany(about);
  await prisma.clientRequest.deleteMany({ where: { id: ids } });
}

/** Removes the vendors offered to the test weddings whose name starts so, or named so, with all that hangs on each. */
async function removeTestVendorOptions(prisma: PrismaService, prefix: string): Promise<void> {
  const named = { name: { startsWith: prefix } };
  const where = { OR: [{ project: named }, { vendor: named }] };
  const rows = await prisma.vendorAssignment.findMany({ where, select: { id: true } });
  const ids = { in: rows.map(({ id }) => id) };
  const document = { ownerType: "vendor_assignment", ownerId: ids } as const;
  const about = { where: { entityType: "vendor_assignment", entityId: ids } } as const;
  await prisma.notification.deleteMany(about);
  await prisma.comment.deleteMany(about);
  await prisma.vendorDeliverable.deleteMany({ where: { vendorAssignmentId: ids } });
  await prisma.vendorAssignment.deleteMany({ where: { id: ids } });
  await prisma.documentAccessLink.deleteMany({ where: { document } });
  await prisma.document.deleteMany({ where: document });
}

/** Removes the test weddings whose name starts so, with their members, budgets, tasks, requests, vendors, functions, hotels and venues. */
export async function removeTestWeddings(prisma: PrismaService, prefix: string): Promise<void> {
  const project = { name: { startsWith: prefix } };
  await removeTestDay(prisma, project);
  await removeTestFiles(prisma, project);
  await removeTestApprovals(prisma, prefix);
  await removeTestTasks(prisma, { project });
  await removeTestRequests(prisma, { project });
  await removeTestVendorOptions(prisma, prefix);
  await prisma.projectMember.deleteMany({ where: { project } });
  await prisma.retentionProposal.deleteMany({ where: { project } });
  await removeTestGuests(prisma, project);
  await prisma.functionProgrammeItem.deleteMany({ where: { weddingFunction: { project } } });
  await prisma.weddingFunction.deleteMany({ where: { project } });
  await prisma.roomingList.deleteMany({ where: { project } });
  await prisma.roomAllocation.deleteMany({ where: { project } });
  await prisma.roomBlock.deleteMany({ where: { project } });
  await prisma.projectHotel.deleteMany({ where: { project } });
  await prisma.externalVenue.deleteMany({ where: { project } });
  await prisma.weddingProject.deleteMany({ where: project });
}

/** Removes whom these weddings invite, with what each answered: before the functions they were asked to. */
export async function removeTestGuests(
  prisma: PrismaService,
  project: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  await removeTestMessages(prisma, project);
  await prisma.guestSupportRequest.deleteMany({ where: { project } });
  await prisma.guestSession.deleteMany({ where: { household: { project } } });
  await prisma.guestCall.deleteMany({ where: { household: { project } } });
  await prisma.rsvpResponse.deleteMany({ where: { household: { project } } });
  await prisma.rsvpToken.deleteMany({ where: { project } });
  await prisma.guestFunctionAttendance.deleteMany({ where: { guest: { project } } });
  await prisma.roomAllocationOccupant.deleteMany({ where: { room: { project } } });
  await prisma.householdStay.deleteMany({ where: { project } });
  await prisma.transferPassenger.deleteMany({ where: { ride: { project } } });
  await prisma.transfer.deleteMany({ where: { project } });
  await prisma.vehicle.deleteMany({ where: { project } });
  await prisma.travelSegmentGuest.deleteMany({ where: { segment: { project } } });
  await prisma.travelSegment.deleteMany({ where: { project } });
  await prisma.identityDocument.deleteMany({ where: { project } });
  await prisma.guest.deleteMany({ where: { project } });
  await prisma.familyGroup.deleteMany({ where: { project } });
  await prisma.weddingGuestSettings.deleteMany({ where: { project } });
}

/** The files kept with these weddings, and those their families were given of them. */
async function removeTestFiles(
  prisma: PrismaService,
  where: Prisma.WeddingProjectWhereInput,
): Promise<void> {
  const rows = await prisma.weddingProject.findMany({ where, select: { id: true } });
  const ownerType = { in: ["wedding_file", "wedding_project", "function", "identity_document"] };
  const document = { ownerType, projectId: { in: rows.map(({ id }) => id) } };
  await prisma.documentAccessLink.deleteMany({ where: { document } });
  await prisma.document.updateMany({ where: document, data: { previousVersionId: null } });
  await prisma.document.deleteMany({ where: document });
}

/** Removes every vendor whose name starts with the tag, with their days, links and papers, and what was offered. */
export async function removeTestVendors(prisma: PrismaService, tag: string): Promise<void> {
  await removeTestVendorOptions(prisma, tag);
  const rows = await prisma.vendor.findMany({
    where: { name: { startsWith: tag } },
    select: { id: true },
  });
  const ids = { in: rows.map(({ id }) => id) };
  const document = { ownerType: "vendor", ownerId: ids } as const;
  await prisma.mediaAsset.deleteMany({ where: document });
  await prisma.vendorAvailability.deleteMany({ where: { vendorId: ids } });
  await prisma.vendorCategoryLink.deleteMany({ where: { vendorId: ids } });
  await prisma.vendor.deleteMany({ where: { id: ids } });
  await prisma.documentAccessLink.deleteMany({ where: { document } });
  await prisma.document.deleteMany({ where: document });
  await prisma.vendorCategory.deleteMany({ where: { name: { startsWith: tag } } });
}

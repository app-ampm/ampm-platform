/*
 * What Rhea's wedding pays AMPM, and what it owes its florist (module G, D-325): a first part that is paid, a
 * second with its invoice still being written, the rest with no amount yet, and one bill, half of it paid. No
 * invoice has gone out, since one that has must have its PDF in the store. Synthetic throughout (data.md). Made
 * once, for a wedding with no milestone at all, so re-seeding never undoes what was done with it since.
 */
import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

function daysFromNow(days: number): Date {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() + days);
  return day;
}

/** Money already moved, as Finance wrote it down. */
const moved = (accountId: string, { projectId, leadUserId }: SeedWedding) => ({
  accountId,
  projectId,
  method: "bank_transfer" as const,
  status: "succeeded" as const,
  recordedBy: leadUserId,
  createdBy: leadUserId,
});

/** The first part, which the family paid two days early. */
async function seedPaid(
  prisma: PrismaClient,
  accountId: string,
  wedding: SeedWedding,
): Promise<void> {
  const { projectId, leadUserId: createdBy } = wedding;
  const first = await prisma.paymentMilestone.create({
    data: {
      projectId,
      createdBy,
      name: "To hold your dates",
      amount: 800_000,
      dueDate: daysFromNow(-20),
      status: "paid",
    },
  });
  await prisma.payment.create({
    data: {
      ...moved(accountId, wedding),
      direction: "inbound",
      counterpartyType: "client",
      purpose: "milestone",
      relatedType: "payment_milestone",
      relatedId: first.id,
      amount: 800_000,
      reference: "UTR SAMPLE 0001",
      paidAt: daysFromNow(-22),
      clientVisible: true,
    },
  });
}

/** The next part, with its invoice still being written, and the rest. */
async function seedOwed(
  prisma: PrismaClient,
  { projectId, leadUserId: createdBy }: SeedWedding,
): Promise<void> {
  const second = await prisma.paymentMilestone.create({
    data: {
      projectId,
      createdBy,
      name: "Before the invitations go",
      amount: 1_000_000,
      dueDate: daysFromNow(12),
    },
  });
  await prisma.invoice.create({
    data: {
      projectId,
      createdBy,
      direction: "issued_to_client",
      paymentMilestoneId: second.id,
      invoiceNumber: "SAMPLE/26-27/014",
      issueDate: daysFromNow(0),
      dueDate: daysFromNow(12),
      totalAmount: 1_000_000,
      status: "draft",
    },
  });
  await prisma.paymentMilestone.create({
    data: { projectId, createdBy, name: "Once the last bill is in" },
  });
}

async function seedBill(
  prisma: PrismaClient,
  accountId: string,
  wedding: SeedWedding,
): Promise<void> {
  const { projectId, leadUserId: createdBy } = wedding;
  const bill = await prisma.invoice.create({
    data: {
      projectId,
      createdBy,
      direction: "received_from_vendor",
      vendorName: "Marigold and Mogra",
      invoiceNumber: "SAMPLE-MM-88",
      issueDate: daysFromNow(-9),
      dueDate: daysFromNow(-2),
      totalAmount: 120_000,
      status: "partially_paid",
    },
  });
  await prisma.payment.create({
    data: {
      ...moved(accountId, wedding),
      direction: "outbound",
      counterpartyType: "vendor",
      purpose: "vendor_payment",
      relatedType: "invoice",
      relatedId: bill.id,
      amount: 60_000,
      reference: "NEFT SAMPLE 0002",
      paidAt: daysFromNow(-5),
    },
  });
}

/** Seeds them; run after the wedding itself. */
export async function seedWeddingPayments(
  prisma: PrismaClient,
  wedding: SeedWedding,
): Promise<void> {
  const { projectId } = wedding;
  if ((await prisma.paymentMilestone.count({ where: { projectId } })) > 0) return;
  const { accountId } = await prisma.weddingProject.findUniqueOrThrow({
    where: { id: projectId },
    select: { accountId: true },
  });
  await seedPaid(prisma, accountId, wedding);
  await seedOwed(prisma, wedding);
  await seedBill(prisma, accountId, wedding);
}

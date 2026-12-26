/*
 * What the closed sample wedding came to (D-432): what its family approved and paid, what the palace and the decorator
 * were paid, and its final account, which Finance prepared and a Super Admin approved. The figures add up as the account's
 * own page adds them. Synthetic throughout.
 */
import type { Prisma } from "../src/generated/prisma/client.js";
import type { ClosedParts } from "./seed-closed-wedding.js";
import { askAboutLine } from "./seed-wedding-budget.js";
import { keepSampleFile, samplePaper } from "./seed-wedding-papers.js";

/** What each part of the budget was to the family, and what it cost AMPM, in whole rupees. */
const LINES = {
  hotel: { category: "venue_and_rooms", title: "The palace for three nights", side: "hotel" },
  decor: { category: "decor", title: "Flowers, lanterns and light", side: "vendor" },
  coaches: { category: "transport", title: "Coaches from the airport", side: null },
} as const;
const PLANNED = { hotel: 2_900_000, decor: 860_000, coaches: 140_000 } as const;
const SPENT = { hotel: 2_465_000, decor: 610_000, coaches: 96_000 } as const;
type LineKey = keyof typeof LINES;

const DECORATOR = "Marigold Lane Décor";
/** The two parts it was paid in, with the day each was due and the day it came. */
const PARTS = [
  { name: "To hold your dates", amount: 1_500_000, sent: -90, due: -75, came: -78, number: "041" },
  { name: "Once it was over", amount: 2_400_000, sent: 4, due: 14, came: 9, number: "067" },
] as const;

/** The approved lines of its budget; answers their ids. */
async function seedLines(
  prisma: Prisma.TransactionClient,
  wedding: ClosedParts,
): Promise<Readonly<Record<LineKey, string>>> {
  const { projectId, leadUserId: createdBy, at } = wedding;
  const make = async (key: LineKey): Promise<string> => {
    const { category: categoryKey, ...line } = LINES[key];
    const category = await prisma.budgetCategory.findUniqueOrThrow({ where: { categoryKey } });
    const amount = PLANNED[key];
    const { id } = await prisma.budgetLine.create({
      data: {
        ...{ ...line, projectId, createdBy, categoryId: category.id, clientVisible: true },
        ...{ estimateAmount: amount, internalCostEstimate: SPENT[key] },
      },
      select: { id: true },
    });
    const when = { asked: at(-80, "12:00"), decided: at(-77, "20:10"), answerBy: at(-70, "18:00") };
    await askAboutLine(prisma, wedding, { id, title: line.title, amount }, true, when);
    return id;
  };
  return { hotel: await make("hotel"), decor: await make("decor"), coaches: await make("coaches") };
}

/** Money that moved, as Finance wrote it down. */
const moved = ({ projectId, accountId, financeUserId }: ClosedParts) => ({
  ...{ projectId, accountId, method: "bank_transfer" as const, status: "succeeded" as const },
  ...{ recordedBy: financeUserId, createdBy: financeUserId },
});

/** What the family was asked for and paid, each with its invoice. */
async function seedParts(prisma: Prisma.TransactionClient, wedding: ClosedParts): Promise<void> {
  const { projectId, financeUserId: createdBy, at, on } = wedding;
  for (const { name, amount, sent, due, came, number } of PARTS) {
    const { id: paymentMilestoneId } = await prisma.paymentMilestone.create({
      data: { projectId, createdBy, name, amount, dueDate: on(due), status: "paid" },
    });
    const invoiceNumber = `SAMPLE/26-27/${number}`;
    const invoice = await prisma.invoice.create({
      data: {
        ...{ projectId, createdBy, direction: "issued_to_client", paymentMilestoneId },
        ...{ invoiceNumber, issueDate: on(sent), dueDate: on(due), totalAmount: amount },
        status: "draft",
      },
    });
    const pdf = await samplePaper("Invoice", name, ["This is a sample. Nobody owes it."]);
    const documentId = await keepSampleFile(prisma, projectId, pdf, {
      ...{ ownerType: "invoice", ownerId: invoice.id, title: `Invoice ${invoiceNumber}` },
      ...{ documentType: "invoice", mimeType: "application/pdf", visibility: "client" },
      ...{ uploadedBy: createdBy, createdAt: at(sent, "11:00") },
    });
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: "paid", sentAt: at(sent, "11:00"), documentId },
    });
    await prisma.payment.create({
      data: {
        ...{ ...moved(wedding), direction: "inbound", counterpartyType: "client", amount },
        ...{ purpose: "milestone", relatedType: "payment_milestone", clientVisible: true },
        ...{ relatedId: paymentMilestoneId, reference: `UTR SAMPLE ${number}` },
        paidAt: at(came, "14:30"),
      },
    });
  }
}

/** One supplier's bill, on its line of the budget and paid in full. */
async function seedBill(
  prisma: Prisma.TransactionClient,
  wedding: ClosedParts,
  bill: {
    readonly from: { readonly hotelId: string } | Decorator;
    readonly number: string;
    readonly budgetLineId: string;
    readonly amount: number;
  },
): Promise<void> {
  const { projectId, financeUserId: createdBy, at, on } = wedding;
  const { from, number, budgetLineId, amount } = bill;
  const isHotel = "hotelId" in from;
  const { id: invoiceId } = await prisma.invoice.create({
    data: {
      ...{ ...from, projectId, createdBy, invoiceNumber: number, totalAmount: amount },
      ...{ issueDate: on(3), dueDate: on(12), status: "paid" },
      direction: isHotel ? "received_from_hotel" : "received_from_vendor",
    },
    select: { id: true },
  });
  const cost = { description: `Bill ${number}`, incurredAt: on(3), amount, invoiceId };
  await prisma.costEntry.create({ data: { ...cost, projectId, budgetLineId, createdBy } });
  await prisma.payment.create({
    data: {
      ...{ ...moved(wedding), direction: "outbound", relatedType: "invoice", relatedId: invoiceId },
      ...{ counterpartyType: isHotel ? "hotel" : "vendor", amount, reference: `NEFT ${number}` },
      ...{ purpose: isHotel ? "hotel_payment" : "vendor_payment", paidAt: at(10, "15:00") },
    },
  });
}

interface Decorator {
  readonly vendorName: string;
  readonly vendorAssignmentId: string;
}

/** What AMPM signed with the decorator, with its paper. */
async function seedContract(
  prisma: Prisma.TransactionClient,
  { projectId, leadUserId: by, at, on }: ClosedParts,
  vendorAssignmentId: string,
): Promise<void> {
  const contract = await prisma.contract.create({
    data: {
      ...{ projectId, partyType: "vendor", vendorName: DECORATOR, vendorAssignmentId },
      ...{ title: LINES.decor.title, amount: SPENT.decor, status: "draft", createdBy: by },
    },
  });
  const pdf = await samplePaper("Contract", contract.title, ["This is a sample. It binds nobody."]);
  const documentId = await keepSampleFile(prisma, projectId, pdf, {
    ...{ ownerType: "contract", ownerId: contract.id, title: contract.title, uploadedBy: by },
    ...{ documentType: "contract", mimeType: "application/pdf", visibility: "internal" },
    createdAt: at(-70, "17:00"),
  });
  const signed = { status: "completed", signedAt: on(-70), documentId } as const;
  await prisma.contract.update({ where: { id: contract.id }, data: signed });
}

/** The decorator the family chose: under contract, its work delivered, and finished. */
async function seedDecorator(
  prisma: Prisma.TransactionClient,
  wedding: ClosedParts,
): Promise<Decorator | null> {
  const { projectId, leadUserId: by, clientUserId, at, on } = wedding;
  const [vendor, category] = await Promise.all([
    prisma.vendor.findFirst({ where: { name: DECORATOR, deletedAt: null } }),
    prisma.vendorCategory.findUnique({ where: { categoryKey: "decor" } }),
  ]);
  if (!vendor || !category) return null;
  const { id: vendorAssignmentId } = await prisma.vendorAssignment.create({
    data: {
      ...{ projectId, vendorId: vendor.id, categoryId: category.id, createdBy: by, isPick: true },
      ...{ scopeText: "Flowers, lanterns and light for both evenings.", shareContact: true },
      ...{ presentedAt: at(-85, "12:00"), presentedBy: by, status: "completed" },
      ...{ clientDecision: "selected", clientDecisionAt: at(-82, "21:15") },
      ...{ clientDecisionBy: clientUserId, clientDecisionComment: "The lanterns, please." },
      ...{ completionConfirmedAt: at(3, "13:00"), completionConfirmedBy: by },
      deliverables: {
        create: ["Lanterns on the terrace", "The mandap’s flowers"].map((title, day) => ({
          ...{ title, dueDate: on(day), status: "accepted" as const, createdBy: by },
          ...{ deliveredAt: at(day, "13:40"), deliveredBy: by },
          ...{ acceptedAt: at(day, "15:10"), acceptedBy: by },
        })),
      },
    },
    select: { id: true },
  });
  await seedContract(prisma, wedding, vendorAssignmentId);
  return { vendorName: DECORATOR, vendorAssignmentId };
}

/** Seeds it all; run after its functions and its team. */
export async function seedClosedMoney(
  prisma: Prisma.TransactionClient,
  wedding: ClosedParts,
): Promise<void> {
  const { projectId, hotelId, financeUserId, adminUserId, at, on } = wedding;
  const lines = await seedLines(prisma, wedding);
  await seedParts(prisma, wedding);
  const palace = { from: { hotelId }, number: "SAMPLE-LP-310", budgetLineId: lines.hotel };
  await seedBill(prisma, wedding, { ...palace, amount: SPENT.hotel });
  const decorator = await seedDecorator(prisma, wedding);
  const flowers = { from: decorator, number: "SAMPLE-ML-52", budgetLineId: lines.decor };
  if (flowers.from) {
    await seedBill(prisma, wedding, { ...flowers, from: flowers.from, amount: SPENT.decor });
  }
  const coaches = { description: "Two coaches, paid on the day", incurredAt: on(0) };
  const spent = { ...coaches, amount: SPENT.coaches, createdBy: financeUserId };
  await prisma.costEntry.create({ data: { ...spent, projectId, budgetLineId: lines.coaches } });
  const billed = PARTS.reduce((sum, { amount }) => sum + amount, 0);
  await prisma.projectFinalAccount.create({
    data: {
      ...{ projectId, status: "approved", version: 3, createdBy: financeUserId },
      ...{ totalClientBilled: billed, totalClientPaid: billed, totalHotelCost: SPENT.hotel },
      totalVendorCost: decorator ? SPENT.decor : 0,
      ...{ totalOtherCost: SPENT.coaches, preparedBy: financeUserId, preparedAt: at(14, "12:20") },
      ...{ approvedBy: adminUserId, approvedAt: at(15, "10:05") },
    },
  });
}

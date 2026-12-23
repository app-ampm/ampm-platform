/*
 * What the vendors of Rhea's wedding asked AMPM, and what its family was offered for them (module H, D-332): a price
 * they agreed to, those they are deciding on, and one they wanted changed, with the next version begun. Synthetic
 * throughout (data.md). Each is made once, so re-seeding never undoes what was done with it since.
 */
import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedVersion {
  readonly title: string;
  readonly inclusions: readonly string[];
  /** In whole rupees: what the family pays. */
  readonly price: number;
  /** How many days ago the family was shown it; a draft when absent. */
  readonly shared?: number;
  /** What they answered, how many days ago, and their words. */
  readonly said?: readonly [
    decision: "accepted" | "revision_requested",
    daysAgo: number,
    comment: string | null,
  ];
}

interface SeedPrice {
  readonly vendor: string;
  /** The budget's own category, and the title of the line there; a new line when it has none of that title. */
  readonly category: string;
  readonly line: string;
  /** What the vendor asked, in whole rupees, with how many days ago; the last is what the proposals are built on. */
  readonly quotes: readonly (readonly [amount: number, daysAgo: number, note: string | null])[];
  readonly versions: readonly SeedVersion[];
}

const PRICES: readonly SeedPrice[] = [
  {
    vendor: "Monsoon Frames",
    category: "photography",
    line: "Photography and film",
    quotes: [
      [560_000, 14, "With a second album, which the family doesn’t need."],
      [525_000, 11, null],
    ],
    versions: [
      {
        title: "Photography and film",
        inclusions: ["Two photographers for all three days", "A film of ten minutes", "An album"],
        price: 690_000,
        shared: 10,
        said: ["accepted", 9, "Yes, please go ahead."],
      },
    ],
  },
  {
    vendor: "Aravalli Sound and Light",
    category: "music_and_artists",
    line: "Band and sound",
    quotes: [[470_000, 3, "They’ll hold the price if we book the crew for the haldi too."]],
    versions: [
      {
        title: "Sound and light for the sangeet",
        inclusions: ["Sound for 220 guests", "Stage light", "A crew all evening"],
        price: 590_000,
        shared: 1,
      },
    ],
  },
  {
    vendor: "Marigold Lane Décor",
    category: "decor",
    line: "Décor for the sangeet",
    quotes: [[300_000, 6, null]],
    versions: [
      {
        title: "Décor for the sangeet",
        inclusions: ["The stage", "The entrance", "Hanging marigolds over the dance floor"],
        price: 395_000,
        shared: 5,
        said: ["revision_requested", 4, "Can we have it without the entrance?"],
      },
      {
        title: "Décor for the sangeet",
        inclusions: ["The stage", "Hanging marigolds over the dance floor"],
        price: 340_000,
      },
    ],
  },
  {
    vendor: "Lakeside Films",
    category: "photography",
    line: "The wedding film",
    quotes: [[760_000, 5, null]],
    versions: [
      {
        title: "The wedding on film",
        inclusions: ["Every function", "A drone", "The film in 6 weeks"],
        price: 950_000,
        shared: 2,
      },
    ],
  },
  {
    vendor: "North Gate Pictures",
    category: "photography",
    line: "The wedding film",
    quotes: [[820_000, 5, null]],
    versions: [
      {
        title: "The wedding on film",
        inclusions: ["Every function", "A long film of each day", "The films in 10 weeks"],
        price: 1_020_000,
        shared: 2,
      },
    ],
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const ago = (days: number): Date => new Date(Date.now() - days * DAY_MS);

interface Offer {
  readonly id: string;
  readonly functionId: string | null;
}

/** The vendor's quotes, the first first; the id of the last. */
async function seedQuotes(
  prisma: PrismaClient,
  { projectId, leadUserId }: SeedWedding,
  offer: Offer,
  quotes: SeedPrice["quotes"],
): Promise<string | null> {
  let quoteId: string | null = null;
  for (const [index, [amount, daysAgo, internalNotes]] of quotes.entries()) {
    const quote = await prisma.vendorQuote.create({
      data: {
        projectId,
        vendorAssignmentId: offer.id,
        versionNumber: index + 1,
        amount,
        receivedOn: ago(daysAgo),
        validUntil: ago(daysAgo - 45),
        internalNotes,
        createdBy: leadUserId,
      },
      select: { id: true },
    });
    quoteId = quote.id;
  }
  return quoteId;
}

/** The line of the budget the price is for: the one of that title, or a planned one put there with it. */
async function lineFor(
  prisma: PrismaClient,
  { projectId, leadUserId }: SeedWedding,
  { functionId }: Offer,
  { category, line, versions }: SeedPrice,
): Promise<string> {
  const known = await prisma.budgetLine.findFirst({
    where: { projectId, title: line, status: "draft", deletedAt: null },
    select: { id: true },
  });
  if (known) return known.id;
  const { id: categoryId } = await prisma.budgetCategory.findUniqueOrThrow({
    where: { categoryKey: category },
    select: { id: true },
  });
  const made = await prisma.budgetLine.create({
    data: {
      projectId,
      categoryId,
      functionId,
      title: line,
      side: "vendor",
      estimateAmount: versions[0]?.price ?? null,
      createdBy: leadUserId,
    },
    select: { id: true },
  });
  return made.id;
}

interface PutProps {
  readonly wedding: SeedWedding;
  readonly proposalId: string;
  readonly versionNumber: number;
  readonly version: SeedVersion & { readonly shared: number };
}

/** The question a version is to the family, and their answer where they gave one. */
async function ask(
  prisma: PrismaClient,
  { wedding, proposalId, versionNumber, version }: PutProps,
) {
  const { projectId, leadUserId, clientUserId } = wedding;
  const [decision, daysAgo, comment] = version.said ?? [];
  const status = decision === "accepted" ? "approved" : (decision ?? "submitted");
  const decidedAt = daysAgo === undefined ? null : ago(daysAgo);
  return prisma.approval.create({
    data: {
      projectId,
      recordType: "vendor_proposal",
      recordId: proposalId,
      versionNumber,
      requestedByUserId: leadUserId,
      requestedAt: ago(version.shared),
      answerBy: ago(version.shared - 7),
      status,
      decidedAt,
      createdBy: leadUserId,
      ...(decidedAt && {
        decisions: {
          create: {
            approverUserId: clientUserId,
            decision: status === "approved" ? "approved" : "revision_requested",
            comment: comment ?? null,
            decidedAt,
          },
        },
      }),
    },
    select: { id: true },
  });
}

/** Where one version was put, and the offer it is for. */
interface PutAt extends PutProps {
  readonly offer: Offer;
  readonly budgetLineId: string;
  readonly internalCost: number | null;
}

/** Shows a version to the family; their yes to it writes its price on its line. */
async function share(prisma: PrismaClient, put: PutAt): Promise<void> {
  const { wedding, proposalId, version, offer, budgetLineId, internalCost } = put;
  const { shared, said, price } = version;
  const { id: approvalId } = await ask(prisma, put);
  await prisma.vendorProposal.update({
    where: { id: proposalId },
    data: {
      status: said ? said[0] : "shared",
      budgetLineId,
      sharedAt: ago(shared),
      sharedBy: wedding.leadUserId,
      approvalId,
      ...(said && { decidedAt: ago(said[1]), decidedBy: wedding.clientUserId }),
    },
  });
  if (said?.[0] !== "accepted") return;
  await prisma.budgetLine.update({
    where: { id: budgetLineId },
    data: {
      status: "approved",
      approvedAmount: price,
      estimateAmount: price,
      internalCostEstimate: internalCost,
      side: "vendor",
      clientVisible: true,
      approvalId,
      vendorAssignmentId: offer.id,
    },
  });
}

/** The versions AMPM wrote, built on the vendor's last quote. */
async function seedVersions(
  prisma: PrismaClient,
  wedding: SeedWedding,
  offer: Offer,
  price: SeedPrice,
): Promise<void> {
  const quoteId = await seedQuotes(prisma, wedding, offer, price.quotes);
  const internalCost = price.quotes.at(-1)?.[0] ?? null;
  const budgetLineId = await lineFor(prisma, wedding, offer, price);
  for (const [index, version] of price.versions.entries()) {
    const { shared, inclusions, title, price: clientAmount } = version;
    const versionNumber = index + 1;
    const { id: proposalId } = await prisma.vendorProposal.create({
      data: {
        projectId: wedding.projectId,
        vendorAssignmentId: offer.id,
        versionNumber,
        title,
        inclusions: [...inclusions],
        clientAmount,
        internalCost,
        quoteId,
        createdBy: wedding.leadUserId,
      },
      select: { id: true },
    });
    if (shared === undefined) continue;
    const at = { wedding, offer, proposalId, versionNumber, budgetLineId, internalCost };
    await share(prisma, { ...at, version: { ...version, shared } });
  }
}

/** Seeds them; run after the wedding's budget and its vendors. */
export async function seedWeddingVendorPrices(
  prisma: PrismaClient,
  wedding: SeedWedding,
): Promise<void> {
  const { projectId } = wedding;
  for (const price of PRICES) {
    const offer = await prisma.vendorAssignment.findFirst({
      where: {
        projectId,
        vendor: { name: price.vendor },
        presentedAt: { not: null },
        status: { in: ["option", "shortlisted", "selected"] },
        deletedAt: null,
      },
      orderBy: { createdAt: "asc" },
      select: { id: true, functionId: true },
    });
    // It may have been taken off since the first seed.
    if (!offer) continue;
    const isThere = await prisma.vendorQuote.count({ where: { vendorAssignmentId: offer.id } });
    if (isThere === 0) await seedVersions(prisma, wedding, offer, price);
  }
}

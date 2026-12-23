/*
 * The budget of Rhea's wedding (module G, D-322): what its family has approved, what they only see so far, and
 * what the team still keeps to itself, with what each costs AMPM. Synthetic throughout (data.md). Made once,
 * for a wedding with no line at all, so re-seeding never undoes what was done with it since.
 */
import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

const DAY_MS = 86_400_000;

interface SeedLine {
  readonly category: string;
  /** The kind of function it is for; without one it is for the whole wedding. */
  readonly about?: string;
  readonly title: string;
  readonly side: "hotel" | "vendor" | null;
  /** In whole rupees: what is planned, and what it costs AMPM; null while nobody knows. */
  readonly planned: number | null;
  readonly pays: number | null;
  readonly stands: "approved" | "shared" | "kept";
  readonly internalNotes?: string;
}

const LINES: readonly SeedLine[] = [
  {
    category: "venue_and_rooms",
    title: "Rooms for three nights",
    side: "hotel",
    planned: 4_200_000,
    pays: 3_570_000,
    stands: "approved",
    internalNotes: "The hotel gives one suite free with every twenty rooms.",
  },
  {
    category: "food_and_drink",
    about: "sangeet",
    title: "Sangeet dinner",
    side: "hotel",
    planned: 1_100_000,
    pays: 940_000,
    stands: "approved",
  },
  {
    category: "decor",
    about: "mehendi",
    title: "Marigold canopy",
    side: "vendor",
    planned: 380_000,
    pays: 265_000,
    stands: "shared",
  },
  {
    category: "music_and_artists",
    about: "sangeet",
    title: "Band and sound",
    side: "vendor",
    planned: 650_000,
    pays: null,
    stands: "shared",
  },
  {
    category: "photography",
    title: "Photography and film",
    side: "vendor",
    planned: 720_000,
    pays: 540_000,
    stands: "kept",
    internalNotes: "Waiting for a second quote before we show it.",
  },
  {
    category: "transport",
    title: "Coaches from the airport",
    side: null,
    planned: null,
    pays: null,
    stands: "kept",
  },
];

/** The family's yes to a line a while ago: the version they were asked about, and the answer that locked it. */
async function approve(
  prisma: PrismaClient,
  { projectId, leadUserId, clientUserId }: SeedWedding,
  line: { readonly id: string; readonly title: string; readonly amount: number },
): Promise<void> {
  const decidedAt = new Date(Date.now() - 6 * DAY_MS);
  const version = await prisma.budgetLineVersion.create({
    data: {
      budgetLineId: line.id,
      versionNumber: 1,
      title: line.title,
      amount: line.amount,
      createdBy: leadUserId,
    },
  });
  const approval = await prisma.approval.create({
    data: {
      projectId,
      recordType: "budget_line",
      recordId: version.id,
      versionNumber: 1,
      requestedByUserId: leadUserId,
      requestedAt: new Date(decidedAt.getTime() - 2 * DAY_MS),
      answerBy: new Date(decidedAt.getTime() + 5 * DAY_MS),
      status: "approved",
      decidedAt,
      createdBy: leadUserId,
      decisions: { create: { approverUserId: clientUserId, decision: "approved", decidedAt } },
    },
  });
  const approvalId = approval.id;
  await prisma.budgetLineVersion.update({ where: { id: version.id }, data: { approvalId } });
  await prisma.budgetLine.update({
    where: { id: line.id },
    data: { status: "approved", approvedAmount: line.amount, approvalId },
  });
}

/** Seeds the budget; run after the wedding's functions, and the categories come with their migration. */
export async function seedWeddingBudget(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, leadUserId: createdBy } = wedding;
  if ((await prisma.budgetLine.count({ where: { projectId } })) > 0) return;
  const categories = await prisma.budgetCategory.findMany();
  const categoryIds = new Map(categories.map(({ id, categoryKey }) => [categoryKey, id]));
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, functionType: { select: { typeKey: true } } },
  });
  const functionIds = new Map(functions.map(({ id, functionType }) => [functionType.typeKey, id]));
  for (const { category, about, planned, pays, stands, ...line } of LINES) {
    const categoryId = categoryIds.get(category);
    if (!categoryId) throw new Error(`there is no budget category "${category}"`);
    const { id } = await prisma.budgetLine.create({
      data: {
        ...line,
        projectId,
        categoryId,
        functionId: (about && functionIds.get(about)) || null,
        estimateAmount: planned,
        internalCostEstimate: pays,
        clientVisible: stands !== "kept",
        createdBy,
      },
      select: { id: true },
    });
    if (stands === "approved" && planned !== null) {
      await approve(prisma, wedding, { id, title: line.title, amount: planned });
    }
  }
}

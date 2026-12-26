/*
 * The budget of Rhea's wedding (module G, D-322): what its family has approved, what they are asked about, what
 * they only see so far, and what the team still keeps to itself, with what each costs AMPM. Synthetic throughout (data.md). Made once,
 * for a wedding with no line at all, so re-seeding never undoes what was done with it since.
 */
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import { ago } from "./seed-shown-versions.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedLine {
  readonly category: string;
  /** The kind of function it is for; without one it is for the whole wedding. */
  readonly about?: string;
  readonly title: string;
  readonly side: "hotel" | "vendor" | null;
  /** In whole rupees: what is planned, and what it costs AMPM; null while nobody knows. */
  readonly planned: number | null;
  readonly pays: number | null;
  readonly stands: "approved" | "asked" | "shared" | "kept";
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
    stands: "asked",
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
    pays: 525_000,
    stands: "kept",
    internalNotes: "The second quote is for one album, as the family asked.",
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

/** When a line of a wedding that is still planned was put to the family, and when they said yes. */
const LATELY = { asked: ago(8), decided: ago(6), answerBy: ago(1) } as const;

/** A line put to the family: the version they were asked about a while ago, and their yes where they gave it. */
export async function askAboutLine(
  prisma: Prisma.TransactionClient,
  { projectId, leadUserId, clientUserId }: SeedWedding,
  line: { readonly id: string; readonly title: string; readonly amount: number },
  isAgreed: boolean,
  when: Readonly<Record<keyof typeof LATELY, Date>> = LATELY,
): Promise<void> {
  const { title, amount } = line;
  const decidedAt = isAgreed ? when.decided : null;
  const version = await prisma.budgetLineVersion.create({
    data: { budgetLineId: line.id, versionNumber: 1, title, amount, createdBy: leadUserId },
  });
  const { id: approvalId } = await prisma.approval.create({
    data: {
      projectId,
      recordType: "budget_line",
      recordId: version.id,
      versionNumber: 1,
      requestedByUserId: leadUserId,
      requestedAt: isAgreed ? when.asked : ago(2),
      answerBy: isAgreed ? when.answerBy : ago(-5),
      status: isAgreed ? "approved" : "submitted",
      decidedAt,
      createdBy: leadUserId,
      ...(decidedAt && {
        decisions: { create: { approverUserId: clientUserId, decision: "approved", decidedAt } },
      }),
    },
  });
  await prisma.budgetLineVersion.update({ where: { id: version.id }, data: { approvalId } });
  await prisma.budgetLine.update({
    where: { id: line.id },
    data: isAgreed
      ? { status: "approved", approvedAmount: amount, approvalId }
      : { status: "proposed" },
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
    if ((stands === "approved" || stands === "asked") && planned !== null) {
      const put = { id, title: line.title, amount: planned };
      await askAboutLine(prisma, wedding, put, stands === "approved");
    }
  }
}

/*
 * The vendors AMPM offered Rhea's wedding (module H, D-330): one of each answer a family gives, one they have still
 * to answer, three filmmakers to choose from (D-333), and one only the team sees, which is taken on those days.
 * Synthetic throughout (data.md). Each is made once, so re-seeding never undoes what was done with it since.
 */
import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedOption {
  readonly vendor: string;
  readonly category: string;
  /** The kind of function it is for; the whole wedding when absent. */
  readonly on?: string;
  readonly scopeText: string;
  readonly internalNotes?: string;
  /** The one AMPM would choose. */
  readonly isPick?: true;
  /** How many days ago the family was sent it; not yet when absent. */
  readonly sent?: number;
  /** What the family said, how many days ago, and their words. */
  readonly said?: readonly [
    decision: "shortlisted" | "selected" | "declined",
    daysAgo: number,
    comment: string,
  ];
}

const OPTIONS: readonly SeedOption[] = [
  {
    vendor: "Monsoon Frames",
    category: "photography",
    scopeText: "Two photographers for every function, and an album six weeks after.",
    sent: 12,
    said: ["selected", 9, "We love the way they work with light."],
  },
  {
    vendor: "Marigold Lane Décor",
    category: "decor",
    on: "sangeet",
    scopeText: "The stage, the entrance and hanging marigolds over the dance floor.",
    internalNotes: "Ask for the lights to be tested the night before.",
    sent: 6,
    said: ["shortlisted", 4, "Can we see it with more white?"],
  },
  {
    vendor: "Aravalli Sound and Light",
    category: "sound_light",
    on: "sangeet",
    scopeText: "Sound for 220 guests, stage light and a crew all evening.",
    sent: 2,
  },
  {
    vendor: "Copper Pot Caterers",
    category: "catering",
    on: "brunch",
    scopeText: "A live counter at the brunch, with Rajasthani and Gujarati dishes.",
    sent: 12,
    said: ["declined", 10, "The hotel is looking after the brunch."],
  },
  {
    vendor: "Folk Voices of Mewar",
    category: "artists",
    on: "mehendi",
    scopeText: "Eight singers and dancers for the welcome.",
    internalNotes: "Booked on our days when we asked. Try for the afternoon.",
  },
  {
    vendor: "Lakeside Films",
    category: "videography",
    scopeText: "Every function on film, with a drone for the lake.",
    isPick: true,
    sent: 3,
  },
  {
    vendor: "North Gate Pictures",
    category: "videography",
    scopeText: "Every function on film, from the first guest to the last dance.",
    sent: 3,
  },
  {
    vendor: "Saffron Reel",
    category: "videography",
    scopeText: "The haldi, the sangeet and the wedding on film.",
    sent: 3,
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const ago = (days: number): Date => new Date(Date.now() - days * DAY_MS);

/** What the options name, by the name each goes by there. */
async function idsOf(prisma: PrismaClient, projectId: string) {
  const [vendors, categories, functions] = await Promise.all([
    prisma.vendor.findMany({
      where: { name: { in: OPTIONS.map(({ vendor }) => vendor) }, deletedAt: null },
      select: { id: true, name: true },
    }),
    prisma.vendorCategory.findMany({ select: { id: true, categoryKey: true } }),
    prisma.weddingFunction.findMany({
      where: { projectId, deletedAt: null },
      select: { id: true, functionType: { select: { typeKey: true } } },
    }),
  ]);
  return {
    vendorIds: new Map(vendors.map(({ id, name }) => [name, id])),
    categoryIds: new Map(categories.map(({ id, categoryKey }) => [categoryKey, id])),
    functionIds: new Map(functions.map((fn) => [fn.functionType.typeKey, fn.id])),
  };
}

/** Seeds them; run after the vendors and the wedding's functions. */
export async function seedWeddingVendors(
  prisma: PrismaClient,
  { projectId, leadUserId, clientUserId }: SeedWedding,
): Promise<void> {
  const { vendorIds, categoryIds, functionIds } = await idsOf(prisma, projectId);
  for (const option of OPTIONS) {
    const { vendor, category, on, sent, said, scopeText, internalNotes, isPick } = option;
    const vendorId = vendorIds.get(vendor);
    const categoryId = categoryIds.get(category);
    const functionId = on ? functionIds.get(on) : null;
    // One of them may have been renamed or taken off since the first seed.
    if (!vendorId || !categoryId || functionId === undefined) continue;
    const isThere = await prisma.vendorAssignment.count({
      where: { projectId, vendorId, categoryId },
    });
    if (isThere > 0) continue;
    await prisma.vendorAssignment.create({
      data: {
        projectId,
        vendorId,
        categoryId,
        functionId,
        scopeText,
        internalNotes: internalNotes ?? null,
        isPick: isPick ?? false,
        createdBy: leadUserId,
        ...(sent === undefined ? {} : { presentedAt: ago(sent), presentedBy: leadUserId }),
        ...(said ? answered(said, clientUserId) : {}),
      },
    });
  }
}

function answered(
  [decision, daysAgo, comment]: NonNullable<SeedOption["said"]>,
  clientUserId: string,
) {
  return {
    status: decision,
    clientDecision: decision,
    clientDecisionAt: ago(daysAgo),
    clientDecisionBy: clientUserId,
    clientDecisionComment: comment,
  };
}

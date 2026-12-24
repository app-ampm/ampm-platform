import type { Prisma } from "../../generated/prisma/client.js";
import { DEMO_USER } from "./demo-baseline.js";

/*
 * The vendors the sample wedding's family was sent (D-333): invented firms marked `is_demo`, so none is ever in
 * AMPM's own list, with one of each answer a family gives and three to choose between. No price is written: an
 * invented one would read as AMPM's own, and the sample shows no budget either (D-326).
 */

const id = (last: string): string => `0192f3a0-7d3e-7b1a-9c2f-0000000006${last}`;

/** One of the sample wedding's functions, by its kind; the whole wedding when absent. */
type FunctionKind = "mehendi" | "sangeet" | "ceremony";

interface SampleVendor {
  /** The last two digits of its two ids. */
  readonly last: string;
  readonly name: string;
  readonly category: string;
  readonly on?: FunctionKind;
  readonly baseCity: string;
  readonly descriptionClient: string;
  readonly scopeText: string;
  readonly isPick?: boolean;
  readonly status?: "shortlisted" | "contracted" | "declined";
  readonly comment?: string;
}

const VENDORS: readonly SampleVendor[] = [
  {
    last: "11",
    name: "Pink City Stories",
    category: "photography",
    baseCity: "Jaipur",
    descriptionClient: "Unposed photographs, mostly by daylight, and a small team nobody notices.",
    scopeText: "Two photographers for all three days, and an album six weeks after.",
    isPick: true,
    status: "shortlisted",
  },
  {
    last: "12",
    name: "Courtyard Films",
    category: "photography",
    baseCity: "Jaipur",
    descriptionClient: "Photographs and film by the same people, with a short film the week after.",
    scopeText: "One photographer and one film-maker for all three days.",
  },
  {
    last: "13",
    name: "Slow Light Studio",
    category: "photography",
    baseCity: "Delhi",
    descriptionClient: "Portraits of both families, taken slowly, and printed large.",
    scopeText: "A portrait hour with each family, and two photographers at the wedding itself.",
  },
  {
    last: "14",
    name: "Genda Phool Décor",
    category: "decor",
    on: "mehendi",
    baseCity: "Jaipur",
    descriptionClient: "Marigolds, mirrors and block-printed cloth, made up on the day.",
    scopeText: "Marigold strings and low seating for 160 people in the courtyard.",
    status: "contracted",
    comment: "Exactly what we had in mind.",
  },
  {
    last: "15",
    name: "Fountain Lawn Sound",
    category: "sound_light",
    on: "sangeet",
    baseCity: "Jaipur",
    descriptionClient: "Sound and stage light, with a crew that stays until the last song.",
    scopeText: "Sound for 240 people, stage light, and a DJ until half past twelve.",
  },
  {
    last: "16",
    name: "The Big Brass Band",
    category: "artists",
    on: "ceremony",
    baseCity: "Jaipur",
    descriptionClient: "Twenty brass players in red coats, for a baraat that everybody hears.",
    scopeText: "Twenty players for the baraat, from the main gate to the hall.",
    status: "declined",
    comment: "We’d like something smaller, with a shehnai.",
  },
];

/** The slice of a Prisma client these are written through: the full client (seed) or a transaction. */
export type SampleVendorWriter = Pick<
  Prisma.TransactionClient,
  "vendor" | "vendorAssignment" | "vendorCategory"
>;

const ago = (now: Date, days: number): Date => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

/** What the family said, in the words of the columns; nothing when it has still to answer. */
function answerOf({ status, comment }: SampleVendor, now: Date) {
  if (!status) return {};
  return {
    status,
    clientDecision: status === "contracted" ? "selected" : status,
    clientDecisionAt: ago(now, 2),
    clientDecisionBy: DEMO_USER.id,
    clientDecisionComment: comment ?? null,
  } as const;
}

/** Takes the sample's vendors off it, before the functions they are for; the count of what went. */
export async function clearSampleVendors(
  db: SampleVendorWriter,
  projectId: string,
): Promise<number> {
  const project = { id: projectId, isDemo: true };
  return (await db.vendorAssignment.deleteMany({ where: { project } })).count;
}

/**
 * Writes them onto the sample wedding, sent four days ago. The firms are written over by their ids and stay, as a
 * demo prospect may have one of their pages open. Answers how many it wrote onto the wedding.
 */
export async function writeSampleVendors(
  db: SampleVendorWriter,
  projectId: string,
  functionIds: ReadonlyMap<string, string>,
  now: Date,
): Promise<number> {
  const rows = await db.vendorCategory.findMany({ select: { id: true, categoryKey: true } });
  const categoryIds = new Map(rows.map((row) => [row.categoryKey, row.id]));
  for (const vendor of VENDORS) {
    const categoryId = categoryIds.get(vendor.category);
    // The migration plants these and none can be deleted: without one the database isn't ours.
    if (!categoryId) throw new Error(`sample wedding: nobody does "${vendor.category}"`);
    const { name, baseCity, descriptionClient } = vendor;
    const vendorId = id(vendor.last);
    const firm = { name, baseCity, descriptionClient, primaryCategoryId: categoryId };
    const fixed = { isDemo: true, status: "active", onboardedAt: now, deletedAt: null } as const;
    await db.vendor.upsert({
      where: { id: vendorId },
      update: { ...firm, ...fixed },
      create: { id: vendorId, ...firm, ...fixed, createdBy: DEMO_USER.id },
    });
    await db.vendorAssignment.create({
      data: {
        id: id(`2${vendor.last.slice(1)}`),
        projectId,
        vendorId,
        categoryId,
        functionId: vendor.on ? (functionIds.get(vendor.on) ?? null) : null,
        scopeText: vendor.scopeText,
        isPick: vendor.isPick ?? false,
        presentedAt: ago(now, 4),
        presentedBy: DEMO_USER.id,
        createdBy: DEMO_USER.id,
        ...answerOf(vendor, now),
      },
    });
  }
  return VENDORS.length;
}

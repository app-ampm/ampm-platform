/*
 * The vendors AMPM's team works with (module H, D-328): one or two of the kinds Rhea's wedding needs, each with who
 * to ring, what the team thinks and what it said of the wedding's days, so the list has one that is free, one that
 * is taken, one nobody has asked and one whose word is old. Synthetic throughout (data.md): no such firm, no such
 * person, reserved numbers and example addresses, and no paper of a bank account. Made once for each name, so
 * re-seeding never undoes what was done with one since.
 */
import type { PrismaClient, VendorAvailabilityStatus } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedVendor {
  readonly name: string;
  readonly status: "prospective" | "active" | "preferred" | "inactive";
  /** What they do, the first first. */
  readonly does: readonly [string, ...string[]];
  readonly baseCity: string;
  readonly serviceArea: string;
  readonly descriptionClient: string;
  /** The last digits of a reserved number (+91 12345 670xx) and the name before the example address. */
  readonly contact: readonly [name: string, digits: string, mailbox: string];
  readonly rating?: readonly [stars: number, notes: string];
  /** What it said of the wedding's own days, and how many days ago. */
  readonly said?: readonly [status: VendorAvailabilityStatus, daysAgo: number, source: string];
}

const VENDORS: readonly SeedVendor[] = [
  {
    name: "Monsoon Frames",
    status: "preferred",
    does: ["photography", "videography"],
    baseCity: "Udaipur",
    serviceArea: "Rajasthan, and further for three days or more",
    descriptionClient: "Quiet, natural photographs, and a short film of each day.",
    contact: ["Studio desk", "41", "studio@monsoonframes"],
    rating: [5, "Album on time at the last two weddings. Book them early."],
    said: ["available", 4, "Their studio, by phone"],
  },
  {
    name: "Marigold Lane Décor",
    status: "active",
    does: ["decor", "tents_props"],
    baseCity: "Udaipur",
    serviceArea: "Udaipur and Kumbhalgarh",
    descriptionClient: "Flower canopies, stages and hanging lights, built in a day.",
    contact: ["Site office", "42", "site@marigoldlane"],
    rating: [4, "Good flowers. Check the lights yourself the night before."],
    said: ["tentative", 9, "Their manager, at the site visit"],
  },
  {
    name: "Aravalli Sound and Light",
    status: "active",
    does: ["sound_light", "sfx"],
    baseCity: "Jaipur",
    serviceArea: "Rajasthan",
    descriptionClient: "Sound, stage light and cold fireworks, with a crew that stays all evening.",
    contact: ["Crew desk", "43", "crew@aravallisound"],
    rating: [3, "Loud generator: ask for the silent one in writing."],
    said: ["available", 47, "Their crew desk, by phone"],
  },
  {
    name: "Folk Voices of Mewar",
    status: "active",
    does: ["artists"],
    baseCity: "Udaipur",
    serviceArea: "Anywhere in India",
    descriptionClient: "Eight singers and dancers, for a welcome or an evening by the lake.",
    contact: ["Booking desk", "44", "book@folkvoices"],
    said: ["booked", 2, "Their booking desk, by email"],
  },
  {
    name: "Copper Pot Caterers",
    status: "prospective",
    does: ["catering"],
    baseCity: "Udaipur",
    serviceArea: "Udaipur",
    descriptionClient: "Rajasthani and Gujarati menus, with live counters.",
    contact: ["Kitchen office", "45", "kitchen@copperpot"],
  },
  {
    name: "Second Shutter",
    status: "inactive",
    does: ["photography"],
    baseCity: "Jaipur",
    serviceArea: "Jaipur",
    descriptionClient: "Photographs for small gatherings.",
    contact: ["Studio desk", "46", "studio@secondshutter"],
    rating: [2, "Sent the pictures five weeks late."],
  },
  {
    name: "Lakeside Films",
    status: "preferred",
    does: ["videography"],
    baseCity: "Udaipur",
    serviceArea: "Rajasthan and Gujarat",
    descriptionClient: "Two filmmakers and a drone. Their films feel like the day did.",
    contact: ["Studio desk", "47", "studio@lakesidefilms"],
    rating: [5, "Film in six weeks, every time."],
    said: ["available", 3, "Their studio, by phone"],
  },
  {
    name: "North Gate Pictures",
    status: "active",
    does: ["videography", "photography"],
    baseCity: "Jaipur",
    serviceArea: "Anywhere in India",
    descriptionClient:
      "Three filmmakers who stay out of the way, and a long film of every function.",
    contact: ["Studio desk", "48", "studio@northgate"],
    said: ["available", 5, "Their studio, by email"],
  },
  {
    name: "Saffron Reel",
    status: "active",
    does: ["videography"],
    baseCity: "Jodhpur",
    serviceArea: "Rajasthan",
    descriptionClient: "One filmmaker, short films with old songs.",
    contact: ["Studio desk", "49", "studio@saffronreel"],
    rating: [4, "Lovely work. One person only, so no two functions at once."],
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function vendorRow(vendor: SeedVendor, categories: ReadonlyMap<string, string>, createdBy: string) {
  const [first, ...also] = vendor.does.map((key) => {
    const id = categories.get(key);
    if (!id) throw new Error(`no vendor category ${key}`);
    return id;
  });
  if (!first) throw new Error(`${vendor.name} does nothing`);
  const [contactName, digits, mailbox] = vendor.contact;
  return {
    name: vendor.name,
    status: vendor.status,
    baseCity: vendor.baseCity,
    serviceArea: vendor.serviceArea,
    descriptionClient: vendor.descriptionClient,
    primaryCategoryId: first,
    otherCategories: { create: also.map((categoryId) => ({ categoryId, createdBy })) },
    contactName,
    phone: `+9112345670${digits}`,
    email: `${mailbox}.example`,
    internalRating: vendor.rating?.[0] ?? null,
    internalNotes: vendor.rating?.[1] ?? null,
    onboardedAt: vendor.status === "prospective" ? null : new Date(),
    createdBy,
  };
}

/** Seeds them; run after the wedding whose days they were asked about. */
export async function seedVendors(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, leadUserId } = wedding;
  const days = await prisma.weddingProject.findUniqueOrThrow({
    where: { id: projectId },
    select: { dateFrom: true, dateTo: true },
  });
  const rows = await prisma.vendorCategory.findMany({ select: { id: true, categoryKey: true } });
  const categories = new Map(rows.map(({ id, categoryKey }) => [categoryKey, id]));
  for (const vendor of VENDORS) {
    const { name, baseCity, said } = vendor;
    if ((await prisma.vendor.count({ where: { name, baseCity } })) > 0) continue;
    const { id: vendorId } = await prisma.vendor.create({
      data: vendorRow(vendor, categories, leadUserId),
    });
    if (!said || !days.dateFrom || !days.dateTo) continue;
    const [status, daysAgo, source] = said;
    const heard = {
      verifiedAt: new Date(Date.now() - daysAgo * DAY_MS),
      verifiedBy: leadUserId,
      createdBy: leadUserId,
    };
    await prisma.vendorAvailability.create({
      data: { vendorId, status, source, dateFrom: days.dateFrom, dateTo: days.dateTo, ...heard },
    });
  }
}

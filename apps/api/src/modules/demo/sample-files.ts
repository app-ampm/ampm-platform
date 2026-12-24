import sharp from "sharp";

import type { Prisma } from "../../generated/prisma/client.js";
import { PdfSheet } from "../../pdf/pdf-sheet.js";
import type { StorageAdapter } from "../../storage/storage.types.js";
import { DEMO_USER } from "./demo-baseline.js";
import { lawn } from "./sample-lawn-art.js";

/*
 * What AMPM shared with the family of the sample wedding (D-344, permission-matrix §6): a plan of the lawn, the dinner
 * and what to pack. Invented like the rest of it, with no price and no name of a guest in any of them. None says a
 * date, since the wedding's days move on every night.
 */

const id = (last: string): string => `0192f3a0-7d3e-7b1a-9c2f-0000000008${last}`;

const PDF = "application/pdf";
const FOOT = "Riya & Arjun, a sample wedding";

/** The dinner, course by course; a dish and what is said of it. */
const DINNER = [
  ["While they dance", [["Pani puri", "Made in front of you"], ["Paneer tikka"], ["Corn seekh"]]],
  [
    "By the fountains",
    [
      ["Dal baati churma", "From Jodhpur, with plenty of ghee"],
      ["Ker sangri"],
      ["Laal maas", "Hot. There is a mild one beside it"],
      ["Gatte ki sabzi", "Jain, without onion or garlic"],
    ],
  ],
  ["Sweet", [["Ghevar"], ["Kulfi, four kinds"]]],
] as const;

const TO_PACK = [
  ["For the mehendi", "Greens, and sleeves that roll up."],
  ["For the haldi", "Yellow, and clothes that may stain."],
  ["For the sangeet", "Shoes you can dance in. The lawn is damp after nine, so no thin heels."],
  ["For the wedding", "Indian formal, and a shawl. The hall is open on one side."],
  ["For everybody", "A hat for the mornings, and the medicines you take every day."],
] as const;

async function dinner(madeOn: Date): Promise<Buffer> {
  const sheet = new PdfSheet({ title: "Dinner at the sangeet", madeOn, foot: FOOT });
  sheet.masthead("Menu");
  sheet.title("Dinner at the sangeet");
  sheet.note("For 240 guests. Everything on the left counter is vegetarian.");
  for (const [course, dishes] of DINNER) {
    sheet.heading(course);
    for (const [dish, more] of dishes) {
      sheet.paragraph(dish);
      if (more) sheet.note(more);
    }
  }
  return sheet.finish();
}

async function packing(madeOn: Date): Promise<Buffer> {
  const sheet = new PdfSheet({ title: "What to pack", madeOn, foot: FOOT });
  sheet.masthead("For your guests");
  sheet.title("What to pack");
  sheet.note("Jaipur is warm by day and cool after dark.");
  for (const [when, what] of TO_PACK) {
    sheet.heading(when);
    sheet.paragraph(what);
  }
  return sheet.finish();
}

interface SampleFile {
  readonly id: string;
  readonly key: string;
  readonly title: string;
  readonly documentType: "floor_plan" | "menu" | "other";
  readonly mimeType: string;
  /** How many days ago the family was given it. */
  readonly shared: number;
  readonly make: (madeOn: Date) => Promise<Buffer>;
}

const FILES: readonly SampleFile[] = [
  {
    id: id("01"),
    key: "sample/files/lawn",
    title: "The lawn, table by table",
    documentType: "floor_plan",
    mimeType: "image/jpeg",
    shared: 3,
    make: () => sharp(Buffer.from(lawn)).jpeg().toBuffer(),
  },
  {
    id: id("02"),
    key: "sample/files/dinner",
    title: "Dinner at the sangeet",
    documentType: "menu",
    mimeType: PDF,
    shared: 8,
    make: dinner,
  },
  {
    id: id("03"),
    key: "sample/files/packing",
    title: "What to pack",
    documentType: "other",
    mimeType: PDF,
    shared: 15,
    make: packing,
  },
];

/** The slice of a Prisma client these are written through: the full client (seed) or a transaction. */
export type SampleFileWriter = Pick<Prisma.TransactionClient, "document" | "documentAccessLink">;

/** The day the files say they were made: any day, so that keeping them again changes nothing. */
const MADE_ON = new Date("2026-12-01T00:00:00Z");

/**
 * Keeps the files where the API keeps its documents. The same keys are written each time.
 *
 *   await keepSampleFiles(storage);
 */
export async function keepSampleFiles(storage: StorageAdapter): Promise<void> {
  for (const { key, mimeType, make } of FILES) {
    await storage.putObject(key, await make(MADE_ON), mimeType);
  }
}

/** Takes the sample's files off it, with the links that were opened to them; the count of files that went. */
export async function clearSampleFiles(db: SampleFileWriter): Promise<number> {
  const ids = { in: FILES.map((file) => file.id) };
  await db.documentAccessLink.deleteMany({ where: { documentId: ids } });
  return (await db.document.deleteMany({ where: { id: ids } })).count;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Writes them onto the sample wedding, shared a few days ago; how many it wrote. */
export async function writeSampleFiles(
  db: SampleFileWriter,
  projectId: string,
  now: Date,
): Promise<number> {
  const { count } = await db.document.createMany({
    data: FILES.map(({ id: fileId, key, title, documentType, mimeType, shared }) => ({
      id: fileId,
      projectId,
      ownerType: "wedding_file",
      ownerId: projectId,
      title,
      documentType,
      storageKey: key,
      mimeType,
      visibility: "client" as const,
      uploadedBy: DEMO_USER.id,
      createdBy: DEMO_USER.id,
      createdAt: new Date(now.getTime() - shared * DAY_MS),
    })),
  });
  return count;
}

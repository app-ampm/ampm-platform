/*
 * The papers of Rhea's wedding (D-324, D-339): the client's contract and the photographer's, signed, each with its
 * PDF, and the files kept with the wedding. One of those has a newer copy the family hasn't been shown, one is the
 * team's own and one is from Rhea. Synthetic throughout (data.md). Made once, for a wedding with no file at all, so
 * re-seeding never undoes what was done with them since.
 */
import { createHash, randomUUID } from "node:crypto";

import { indiaDate } from "@ampm/core";
import sharp from "sharp";

import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import { lawn } from "../src/modules/demo/sample-lawn-art.js";
import { PdfSheet } from "../src/pdf/pdf-sheet.js";
import { LocalStorageAdapter } from "../src/storage/local.adapter.js";
import { ago } from "./seed-shown-versions.js";
import type { SeedWedding } from "./seed-wedding.js";

const PDF = "application/pdf";
/** The contracts that are signed, with how many days ago: the photographer's once the family had said yes to them. */
const SIGNED = [
  ["Planning and running the wedding", 14],
  ["Three days of photography and film", 7],
] as const;

/** A sample paper: its kind over its title, and a line or two. */
export async function samplePaper(
  kind: string,
  title: string,
  lines: readonly string[],
): Promise<Buffer> {
  const sheet = new PdfSheet({ title, madeOn: new Date(), foot: "A sample, for trying AMPM out" });
  sheet.masthead(kind);
  sheet.title(title);
  for (const line of lines) sheet.paragraph(line);
  return sheet.finish();
}

type Kept = Pick<
  Prisma.DocumentUncheckedCreateInput,
  "ownerType" | "ownerId" | "title" | "documentType" | "mimeType" | "visibility" | "uploadedBy"
> &
  Partial<
    Pick<Prisma.DocumentUncheckedCreateInput, "previousVersionId" | "versionNumber" | "createdAt">
  >;

/** Keeps a file as an uploaded one is kept, and answers its id. */
export async function keepSampleFile(
  prisma: Prisma.TransactionClient,
  projectId: string,
  bytes: Buffer,
  kept: Kept,
): Promise<string> {
  const storage = new LocalStorageAdapter(process.env["STORAGE_LOCAL_DIR"] ?? ".storage", "");
  const storageKey = `documents/${kept.ownerType}/${kept.ownerId}/${randomUUID()}`;
  await storage.putObject(storageKey, bytes, kept.mimeType);
  const { id } = await prisma.document.create({
    data: {
      ...kept,
      projectId,
      storageKey,
      sizeBytes: bytes.length,
      checksum: createHash("sha256").update(bytes).digest("hex"),
      createdBy: kept.uploadedBy ?? null,
    },
    select: { id: true },
  });
  return id;
}

/** Signs a contract as the team would have: its paper, its day, its lines and the vendor's own standing. */
async function sign(
  prisma: PrismaClient,
  wedding: SeedWedding,
  [title, daysAgo]: (typeof SIGNED)[number],
): Promise<void> {
  const { projectId, leadUserId } = wedding;
  const contract = await prisma.contract.findFirst({
    where: { projectId, title, status: { in: ["draft", "sent"] }, deletedAt: null },
    select: { id: true, vendorAssignmentId: true },
  });
  if (!contract) return;
  const documentId = await keepSampleFile(
    prisma,
    projectId,
    await samplePaper("Contract", title, ["This is a sample. It binds nobody."]),
    {
      ownerType: "contract",
      ownerId: contract.id,
      title,
      documentType: "contract",
      mimeType: PDF,
      visibility: "internal",
      uploadedBy: leadUserId,
      createdAt: ago(daysAgo),
    },
  );
  const { id, vendorAssignmentId } = contract;
  // A day of India's, as the form stores it: at two in the morning there it is still yesterday in UTC.
  const signed = { status: "signed", signedAt: indiaDate(ago(daysAgo)), documentId } as const;
  await prisma.contract.update({ where: { id }, data: signed });
  await prisma.budgetLine.updateMany({
    where: { contractId: id, status: "approved" },
    data: { status: "committed" },
  });
  if (!vendorAssignmentId) return;
  await prisma.vendorAssignment.update({
    where: { id: vendorAssignmentId },
    data: { status: "contracted" },
  });
}

/** The files kept with the wedding itself. */
async function seedFiles(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, leadUserId, staffUserId, clientUserId } = wedding;
  const plan = {
    ownerType: "wedding_file",
    ownerId: projectId,
    title: "The lawn, table by table",
    documentType: "floor_plan",
    mimeType: "image/jpeg",
    uploadedBy: staffUserId,
  } as const;
  const drawn = await sharp(Buffer.from(lawn)).jpeg().toBuffer();
  const first = { ...plan, visibility: "client", createdAt: ago(8) } as const;
  const previousVersionId = await keepSampleFile(prisma, projectId, drawn, first);
  const turned = await sharp(drawn).flop().toBuffer();
  const newer = { ...plan, visibility: "internal", createdAt: ago(1) } as const;
  await keepSampleFile(prisma, projectId, turned, {
    ...newer,
    versionNumber: 2,
    previousVersionId,
  });
  const pages = { ownerType: "wedding_file", ownerId: projectId, mimeType: PDF } as const;
  const coaches = ["Two coaches stop at the east gate.", "The band unloads at the kitchen door."];
  await keepSampleFile(
    prisma,
    projectId,
    await samplePaper("For the team", "Where the coaches stop", coaches),
    {
      ...pages,
      title: "Where the coaches stop",
      documentType: "other",
      visibility: "internal",
      uploadedBy: leadUserId,
      createdAt: ago(5),
    },
  );
  const songs = ["The cousins’ medley, about six minutes.", "Something slow for the grandparents."];
  await keepSampleFile(
    prisma,
    projectId,
    await samplePaper("From Rhea", "Songs for the family dances", songs),
    {
      ...pages,
      title: "Songs for the family dances",
      documentType: "other",
      visibility: "client",
      uploadedBy: clientUserId,
      createdAt: ago(3),
    },
  );
}

/** Seeds them; run after the wedding's contracts, its budget and its vendors. */
export async function seedWeddingPapers(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId } = wedding;
  if ((await prisma.document.count({ where: { projectId } })) > 0) return;
  for (const contract of SIGNED) await sign(prisma, wedding, contract);
  await seedFiles(prisma, wedding);
}

/*
 * What AMPM is designing for Rhea's wedding (module I, D-336): one of each place a design can stand. The sangeet's
 * stage is with the family for the second time, the mood board is agreed to, the invitation is still the team's own,
 * and the mehendi entrance is only a brief. Each is made once, so re-seeding never undoes what was done with it since.
 */
import { randomUUID } from "node:crypto";

import sharp from "sharp";

import type {
  DesignCategory,
  DesignStatus,
  DesignVersionStatus,
  PrismaClient,
} from "../src/generated/prisma/client.js";
import { board, card, stage, swing } from "../src/modules/demo/sample-design-art.js";
import {
  THUMBNAIL_MAX_EDGE,
  thumbnailKeyOf,
  WEB_MAX_EDGE,
  webKeyOf,
} from "../src/modules/media/media-content.js";
import { LocalStorageAdapter } from "../src/storage/local.adapter.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedVersion {
  readonly summary: string;
  readonly status: DesignVersionStatus;
  readonly pictures: readonly (readonly [svg: string, caption: string])[];
  /** How many days ago the family was shown it; a draft when absent. */
  readonly shared?: number;
  /** What they answered, how many days ago, and their words. */
  readonly said?: readonly ["approved" | "revision_requested", daysAgo: number, comment: string];
  readonly note?: string;
}

interface SeedDesign {
  readonly title: string;
  readonly category: DesignCategory;
  readonly status: DesignStatus;
  /** The kind of function it is for; the whole wedding when absent. */
  readonly on?: string;
  readonly brief: string;
  readonly versions: readonly SeedVersion[];
}

const DESIGNS: readonly SeedDesign[] = [
  {
    title: "The sangeet stage",
    category: "render",
    status: "review",
    on: "sangeet",
    brief:
      "Marigolds and mirrors, room for forty dancers, and a swing the grandparents can sit on.",
    versions: [
      {
        summary: "Three arches with marigolds over the whole stage.",
        status: "superseded",
        pictures: [[stage, "From the dance floor"]],
        shared: 12,
        said: ["revision_requested", 9, "We love it. Can the swing be the middle of it all?"],
        note: "The hotel wants the arches at least three metres from the pool.",
      },
      {
        summary: "The swing in the middle arch, and flowers tied to its ropes.",
        status: "shared",
        pictures: [
          [stage, "From the dance floor"],
          [swing, "The swing, close"],
        ],
        shared: 2,
        note: "Keep the seat low: the grandparents will use it.",
      },
    ],
  },
  {
    title: "Colours for the three days",
    category: "moodboard",
    status: "approved",
    brief: "Something the whole family can wear to.",
    versions: [
      {
        summary: "Marigold, rose and leaf green over a night sky.",
        status: "approved",
        pictures: [[board, "Colours and cloth"]],
        shared: 24,
        said: ["approved", 22, "Exactly this."],
      },
    ],
  },
  {
    title: "The invitation card",
    category: "invitation",
    status: "in_progress",
    brief: "Printed, with a matching one to send by phone.",
    versions: [
      {
        summary: "Rose and gold, with marigolds on both sides.",
        status: "draft",
        pictures: [[card, "The front"]],
        note: "Check the order of the two letters with the family before this goes.",
      },
    ],
  },
  {
    title: "The mehendi entrance",
    category: "concept",
    status: "briefing",
    on: "mehendi",
    brief: "Bright, by day, and nothing that needs power.",
    versions: [],
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const ago = (days: number): Date => new Date(Date.now() - days * DAY_MS);

/** The version one picture is for, and who made it. */
interface PictureOf {
  readonly versionId: string;
  readonly sortOrder: number;
  readonly isShown: boolean;
  readonly by: string;
}

/** Keeps a drawing as an uploaded picture is kept: the file, and the two sizes it is shown at. */
async function seedPicture(
  prisma: PrismaClient,
  storage: LocalStorageAdapter,
  [svg, caption]: SeedVersion["pictures"][number],
  { versionId, sortOrder, isShown, by }: PictureOf,
): Promise<void> {
  const original = await sharp(Buffer.from(svg)).jpeg().toBuffer();
  const fit = (edge: number) => sharp(original).resize(edge, edge, { fit: "inside" }).toBuffer();
  const storageKey = `design_version/${versionId}/${randomUUID()}`;
  const keys = { thumbnailKey: thumbnailKeyOf(storageKey), webKey: webKeyOf(storageKey) };
  await storage.putObject(storageKey, original, "image/jpeg");
  await storage.putObject(keys.thumbnailKey, await fit(THUMBNAIL_MAX_EDGE), "image/jpeg");
  await storage.putObject(keys.webKey, await fit(WEB_MAX_EDGE), "image/jpeg");
  await prisma.mediaAsset.create({
    data: {
      ownerType: "design_version",
      ownerId: versionId,
      kind: "image",
      storageKey,
      ...keys,
      mimeType: "image/jpeg",
      sizeBytes: original.length,
      scanStatus: "clean",
      caption,
      sortOrder,
      visibility: isShown ? "client" : "internal",
      rightsStatus: "owned",
      uploadedBy: by,
      createdBy: by,
    },
  });
}

/** Where one version goes, and which it is. */
interface VersionAt {
  readonly wedding: SeedWedding;
  readonly designItemId: string;
  readonly versionId: string;
  readonly versionNumber: number;
}

/** The question a version is to the family, and their answer where they gave one; the id of the approval. */
async function ask(
  prisma: PrismaClient,
  { wedding, versionId, versionNumber }: VersionAt,
  { said, status }: SeedVersion,
  shared: number,
): Promise<string> {
  const [decision, daysAgo, comment] = said ?? [];
  const decidedAt = daysAgo === undefined ? null : ago(daysAgo);
  const { id } = await prisma.approval.create({
    data: {
      projectId: wedding.projectId,
      recordType: "design_version",
      recordId: versionId,
      versionNumber,
      requestedByUserId: wedding.staffUserId,
      requestedAt: ago(shared),
      answerBy: ago(shared - 7),
      status: status === "superseded" ? "superseded" : (decision ?? "submitted"),
      decidedAt,
      createdBy: wedding.staffUserId,
      ...(decision &&
        decidedAt && {
          decisions: {
            create: {
              approverUserId: wedding.clientUserId,
              decision,
              comment: comment ?? null,
              decidedAt,
            },
          },
        }),
    },
    select: { id: true },
  });
  return id;
}

/** One version of a design, with its pictures, the team's note and what the family was asked. */
async function seedVersion(
  prisma: PrismaClient,
  storage: LocalStorageAdapter,
  at: VersionAt,
  version: SeedVersion,
): Promise<void> {
  const { staffUserId: by, leadUserId, clientUserId } = at.wedding;
  const { versionId, versionNumber, designItemId } = at;
  const { shared, said, summary, status, note } = version;
  const asked =
    shared === undefined
      ? null
      : { sharedAt: ago(shared), sharedBy: by, approvalId: await ask(prisma, at, version, shared) };
  const answered = said && { decidedAt: ago(said[1]), decidedBy: clientUserId };
  const data = { id: versionId, designItemId, versionNumber, summary, status, createdBy: by };
  await prisma.designVersion.create({ data: { ...data, ...asked, ...answered } });
  for (const [sortOrder, picture] of version.pictures.entries()) {
    const of = { versionId, sortOrder, isShown: asked !== null, by };
    await seedPicture(prisma, storage, picture, of);
  }
  if (!note) return;
  const subject = { entityType: "design_version", entityId: versionId } as const;
  const line = { body: note, isInternal: true, authorUserId: leadUserId, createdBy: leadUserId };
  await prisma.comment.create({ data: { ...subject, ...line } });
}

/** Seeds them; run after the wedding's functions. The pictures go where the API keeps its own. */
export async function seedWeddingDesigns(
  prisma: PrismaClient,
  wedding: SeedWedding,
): Promise<void> {
  const { projectId, staffUserId } = wedding;
  const storage = new LocalStorageAdapter(process.env["STORAGE_LOCAL_DIR"] ?? ".storage", "");
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, functionType: { select: { typeKey: true } } },
  });
  const functionIds = new Map(functions.map((fn) => [fn.functionType.typeKey, fn.id]));
  for (const { title, category, status, on, brief, versions } of DESIGNS) {
    if ((await prisma.designItem.count({ where: { projectId, title } })) > 0) continue;
    const { id: designItemId } = await prisma.designItem.create({
      data: {
        projectId,
        functionId: (on && functionIds.get(on)) ?? null,
        category,
        title,
        briefText: brief,
        status,
        ownerUserId: staffUserId,
        clientVisible: versions.some(({ shared }) => shared !== undefined),
        createdBy: staffUserId,
      },
      select: { id: true },
    });
    for (const [index, version] of versions.entries()) {
      const at = { wedding, designItemId, versionId: randomUUID(), versionNumber: index + 1 };
      await seedVersion(prisma, storage, at, version);
    }
  }
}

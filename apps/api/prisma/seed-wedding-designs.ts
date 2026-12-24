/*
 * What AMPM is designing for Rhea's wedding (module I, D-336): one of each place a design can stand. The sangeet's
 * stage is with the family for the second time, the mood board is agreed to, the invitation is still the team's own,
 * and the mehendi entrance is only a brief. Each is made once, so re-seeding never undoes what was done with it since.
 */
import { randomUUID } from "node:crypto";

import type { DesignCategory, DesignStatus, PrismaClient } from "../src/generated/prisma/client.js";
import { board, card, stage, swing } from "../src/modules/demo/sample-design-art.js";
import { LocalStorageAdapter } from "../src/storage/local.adapter.js";
import {
  ago,
  askFamily,
  seedPicture,
  type SeedPicture,
  type SeedShown,
} from "./seed-shown-versions.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedVersion extends SeedShown {
  readonly summary: string;
  readonly pictures: readonly SeedPicture[];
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

/** Where one version goes, and which it is. */
interface VersionAt {
  readonly wedding: SeedWedding;
  readonly designItemId: string;
  readonly versionId: string;
  readonly versionNumber: number;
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
  const about = { recordType: "design_version", recordId: versionId, versionNumber } as const;
  const asked = await askFamily(prisma, at.wedding, about, version);
  const answered = said && { decidedAt: ago(said[1]), decidedBy: clientUserId };
  const data = { id: versionId, designItemId, versionNumber, summary, status, createdBy: by };
  await prisma.designVersion.create({ data: { ...data, ...asked, ...answered } });
  for (const [sortOrder, picture] of version.pictures.entries()) {
    const of = { sortOrder, isShown: shared !== undefined, by };
    const owner = { ownerType: "design_version", ownerId: versionId } as const;
    await seedPicture(prisma, storage, picture, { ...owner, ...of });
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

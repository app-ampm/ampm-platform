import sharp from "sharp";

import type { Prisma } from "../../generated/prisma/client.js";
import type { StorageAdapter } from "../../storage/storage.types.js";
import {
  THUMBNAIL_MAX_EDGE,
  thumbnailKeyOf,
  WEB_MAX_EDGE,
  webKeyOf,
} from "../media/media-content.js";
import { DEMO_USER } from "./demo-baseline.js";
import { board, card, stage, swing } from "./sample-design-art.js";

/*
 * What AMPM designs for the sample wedding (D-337): the sangeet's stage, which waits for the family's answer for the
 * second time, colours they agreed to, and an invitation they asked to have changed. The pictures are AMPM's own
 * drawings, and the family's comments the invented family's. Nothing here reaches a real wedding or a member of staff.
 */

const id = (last: string): string => `0192f3a0-7d3e-7b1a-9c2f-0000000007${last}`;

const ART = { board, card, stage, swing } as const;
type Art = keyof typeof ART;

type Answer = readonly [
  decision: "approved" | "revision_requested",
  daysAgo: number,
  comment: string,
];
type Pin = readonly [x: number, y: number, body: string];

interface SampleVersion {
  /** The last two digits of its id; of its approval, its first picture and its first comment, those after it. */
  readonly last: number;
  readonly summary: string;
  readonly status: "shared" | "approved" | "revision_requested" | "superseded";
  readonly pictures: readonly (readonly [art: Art, caption: string])[];
  /** How many days ago the family was shown it. */
  readonly shared: number;
  readonly said?: Answer;
  /** What they wrote on its first picture. */
  readonly pins?: readonly Pin[];
}

interface SampleDesign {
  readonly last: string;
  readonly title: string;
  readonly category: "render" | "moodboard" | "invitation";
  readonly status: "review" | "approved" | "in_progress";
  /** The kind of function it is for; the whole wedding when absent. */
  readonly on?: "sangeet";
  readonly versions: readonly SampleVersion[];
}

const DESIGNS: readonly SampleDesign[] = [
  {
    last: "01",
    title: "The sangeet stage",
    category: "render",
    status: "review",
    on: "sangeet",
    versions: [
      {
        last: 10,
        summary: "Three arches, with marigolds over the whole stage.",
        status: "superseded",
        pictures: [["stage", "From the dance floor"]],
        shared: 12,
        said: ["revision_requested", 9, "We love it. Can the swing be the middle of it all?"],
        pins: [[0.5, 0.58, "This swing. Could it be bigger?"]],
      },
      {
        last: 20,
        summary: "A wider swing in the middle arch, with flowers tied to its ropes.",
        status: "shared",
        pictures: [
          ["swing", "The swing, close"],
          ["stage", "From the dance floor"],
        ],
        shared: 2,
        pins: [
          [0.5, 0.74, "Is it low enough for our grandparents?"],
          [0.27, 0.3, "These flowers are perfect."],
        ],
      },
    ],
  },
  {
    last: "02",
    title: "Colours for the three days",
    category: "moodboard",
    status: "approved",
    versions: [
      {
        last: 30,
        summary: "Marigold, rose and leaf green over a night sky.",
        status: "approved",
        pictures: [["board", "Colours and cloth"]],
        shared: 24,
        said: ["approved", 22, "Exactly this."],
      },
    ],
  },
  {
    last: "03",
    title: "The invitation card",
    category: "invitation",
    status: "in_progress",
    versions: [
      {
        last: 40,
        summary: "Rose and gold, with marigolds on both sides.",
        status: "revision_requested",
        pictures: [["card", "The front"]],
        shared: 6,
        said: ["revision_requested", 5, "Could both our letters be the same size?"],
      },
    ],
  },
];

/** The slice of a Prisma client these are written through: the full client (seed) or a transaction. */
export type SampleDesignWriter = Pick<
  Prisma.TransactionClient,
  "approval" | "approvalDecision" | "comment" | "designItem" | "designVersion" | "mediaAsset"
>;

const DAY_MS = 24 * 60 * 60 * 1000;
const ago = (now: Date, days: number): Date => new Date(now.getTime() - days * DAY_MS);
const by = { createdBy: DEMO_USER.id };

const artKey = (art: string): string => `sample/designs/${art}`;
const versionId = ({ last }: SampleVersion): string => id(String(last));
const VERSION_IDS = DESIGNS.flatMap(({ versions }) => versions.map(versionId));

/**
 * Keeps the drawings where the API keeps its pictures. The same keys are written each time, so doing it again
 * changes nothing.
 *
 *   await keepSampleArt(storage);
 */
export async function keepSampleArt(storage: StorageAdapter): Promise<void> {
  for (const [art, drawing] of Object.entries(ART)) {
    const key = artKey(art);
    const original = await sharp(Buffer.from(drawing)).jpeg().toBuffer();
    const fit = (edge: number) => sharp(original).resize(edge, edge, { fit: "inside" }).toBuffer();
    await storage.putObject(key, original, "image/jpeg");
    await storage.putObject(thumbnailKeyOf(key), await fit(THUMBNAIL_MAX_EDGE), "image/jpeg");
    await storage.putObject(webKeyOf(key), await fit(WEB_MAX_EDGE), "image/jpeg");
  }
}

/** Takes the sample's designs off it, before the functions they are for; the count of what went. */
export async function clearSampleDesigns(
  db: SampleDesignWriter,
  projectId: string,
): Promise<number> {
  const project = { id: projectId, isDemo: true };
  const onVersions = { in: VERSION_IDS };
  await db.comment.deleteMany({ where: { entityType: "design_version", entityId: onVersions } });
  await db.mediaAsset.deleteMany({ where: { ownerType: "design_version", ownerId: onVersions } });
  await db.designVersion.deleteMany({ where: { design: { project } } });
  await db.approvalDecision.deleteMany({ where: { approval: { project } } });
  await db.approval.deleteMany({ where: { project } });
  return (await db.designItem.deleteMany({ where: { project } })).count;
}

/** The question the version was, and what they answered; the id of the approval. */
async function ask(
  db: SampleDesignWriter,
  projectId: string,
  version: SampleVersion,
  number: number,
  now: Date,
): Promise<string> {
  const [decision, daysAgo = 0, comment] = version.said ?? [];
  const decidedAt = decision ? ago(now, daysAgo) : null;
  const approvalId = id(String(version.last + 1));
  await db.approval.create({
    data: {
      id: approvalId,
      projectId,
      recordType: "design_version",
      recordId: versionId(version),
      versionNumber: number,
      requestedByUserId: DEMO_USER.id,
      requestedAt: ago(now, version.shared),
      answerBy: ago(now, version.shared - 7),
      status: version.status === "shared" ? "submitted" : version.status,
      decidedAt,
      ...by,
      ...(decision &&
        decidedAt && {
          decisions: {
            create: {
              approverUserId: DEMO_USER.id,
              decision,
              comment: comment ?? null,
              decidedAt,
              ...by,
            },
          },
        }),
    },
  });
  return approvalId;
}

/** Its pictures, and what the family wrote on the first of them. */
async function writePictures(db: SampleDesignWriter, version: SampleVersion): Promise<void> {
  const ownerId = versionId(version);
  const pictureId = (index: number) => id(String(version.last + 2 + index));
  await db.mediaAsset.createMany({
    data: version.pictures.map(([art, caption], index) => ({
      id: pictureId(index),
      ownerType: "design_version" as const,
      ownerId,
      kind: "image" as const,
      storageKey: artKey(art),
      thumbnailKey: thumbnailKeyOf(artKey(art)),
      webKey: webKeyOf(artKey(art)),
      mimeType: "image/jpeg",
      sizeBytes: 1,
      scanStatus: "clean" as const,
      caption,
      sortOrder: index,
      visibility: "demo" as const,
      rightsStatus: "owned" as const,
      uploadedBy: DEMO_USER.id,
      ...by,
    })),
  });
  await db.comment.createMany({
    data: (version.pins ?? []).map(([x, y, body], index) => ({
      id: id(String(version.last + 5 + index)),
      entityType: "design_version" as const,
      entityId: ownerId,
      authorUserId: DEMO_USER.id,
      body,
      isInternal: false,
      annotationJson: { pictureId: pictureId(0), x, y },
      ...by,
    })),
  });
}

/** Writes them onto the sample wedding, with days that are always a little while ago; how many it wrote. */
export async function writeSampleDesigns(
  db: SampleDesignWriter,
  projectId: string,
  functionIds: ReadonlyMap<string, string>,
  now: Date,
): Promise<number> {
  for (const { last, title, category, status, on, versions } of DESIGNS) {
    const designItemId = id(last);
    const functionId = on ? (functionIds.get(on) ?? null) : null;
    const design = { id: designItemId, projectId, functionId, category, title, status };
    const owner = { ownerUserId: DEMO_USER.id, clientVisible: true, ...by };
    await db.designItem.create({ data: { ...design, ...owner } });
    for (const [index, version] of versions.entries()) {
      const versionNumber = index + 1;
      const approvalId = await ask(db, projectId, version, versionNumber, now);
      const { summary, status: stands, shared, said } = version;
      const answered = said && { decidedAt: ago(now, said[1]), decidedBy: DEMO_USER.id };
      const asked = { sharedAt: ago(now, shared), sharedBy: DEMO_USER.id, approvalId };
      const made = { id: versionId(version), designItemId, versionNumber, summary, ...by };
      await db.designVersion.create({ data: { ...made, status: stands, ...asked, ...answered } });
      await writePictures(db, version);
    }
  }
  return DESIGNS.length;
}

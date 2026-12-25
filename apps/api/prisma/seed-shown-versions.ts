/*
 * What the sample designs (D-336), invitations (D-338) and menus (D-378) of Rhea's wedding have in common: a version
 * with its pictures, kept as uploaded ones are, and the question it is to the family with their answer.
 */
import { randomUUID } from "node:crypto";

import type { VersionStatus } from "@ampm/core";
import sharp from "sharp";

import type { PrismaClient } from "../src/generated/prisma/client.js";
import {
  THUMBNAIL_MAX_EDGE,
  thumbnailKeyOf,
  WEB_MAX_EDGE,
  webKeyOf,
} from "../src/modules/media/media-content.js";
import type { LocalStorageAdapter } from "../src/storage/local.adapter.js";
import type { SeedWedding } from "./seed-wedding.js";

/** A drawing and what is said under it. */
export type SeedPicture = readonly [svg: string, caption: string];

/** How far a version got with the family. */
export interface SeedShown {
  readonly status: VersionStatus;
  /** How many days ago the family was shown it; a draft when absent. */
  readonly shared?: number;
  /** What they answered, how many days ago, and their words. */
  readonly said?: readonly ["approved" | "revision_requested", daysAgo: number, comment: string];
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const ago = (days: number): Date => new Date(Date.now() - days * DAY_MS);

/** Whose a picture is, and who made it. */
interface PictureOf {
  readonly ownerType: "design_version" | "invitation_version";
  readonly ownerId: string;
  readonly sortOrder: number;
  readonly isShown: boolean;
  readonly by: string;
}

/** Keeps a drawing as an uploaded picture is kept: the file, and the two sizes it is shown at. */
export async function seedPicture(
  prisma: PrismaClient,
  storage: LocalStorageAdapter,
  [svg, caption]: SeedPicture,
  { ownerType, ownerId, sortOrder, isShown, by }: PictureOf,
): Promise<void> {
  const original = await sharp(Buffer.from(svg)).jpeg().toBuffer();
  const fit = (edge: number) => sharp(original).resize(edge, edge, { fit: "inside" }).toBuffer();
  const storageKey = `${ownerType}/${ownerId}/${randomUUID()}`;
  const keys = { thumbnailKey: thumbnailKeyOf(storageKey), webKey: webKeyOf(storageKey) };
  await storage.putObject(storageKey, original, "image/jpeg");
  await storage.putObject(keys.thumbnailKey, await fit(THUMBNAIL_MAX_EDGE), "image/jpeg");
  await storage.putObject(keys.webKey, await fit(WEB_MAX_EDGE), "image/jpeg");
  await prisma.mediaAsset.create({
    data: {
      ownerType,
      ownerId,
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

/** The version a family is asked about. */
interface AskedAbout {
  readonly recordType: "design_version" | "invitation_version" | "menu_version";
  readonly recordId: string;
  readonly versionNumber: number;
}

/** The question a version is to the family, with their answer where they gave one; null for one they weren't shown. */
export async function askFamily(
  prisma: PrismaClient,
  { projectId, staffUserId, clientUserId }: SeedWedding,
  about: AskedAbout,
  { shared, said, status }: SeedShown,
) {
  if (shared === undefined) return null;
  const [decision, daysAgo, comment] = said ?? [];
  const decidedAt = daysAgo === undefined ? null : ago(daysAgo);
  const answer = decision && {
    approverUserId: clientUserId,
    decision,
    comment: comment ?? null,
    decidedAt: decidedAt ?? new Date(),
  };
  const { id: approvalId } = await prisma.approval.create({
    data: {
      projectId,
      ...about,
      requestedByUserId: staffUserId,
      requestedAt: ago(shared),
      answerBy: ago(shared - 7),
      status: status === "superseded" ? "superseded" : (decision ?? "submitted"),
      decidedAt,
      createdBy: staffUserId,
      ...(answer && { decisions: { create: answer } }),
    },
    select: { id: true },
  });
  return { sharedAt: ago(shared), sharedBy: staffUserId, approvalId };
}

/*
 * How ready Rhea's functions are (module F, phase 4, D-401): her Sangeet has AMPM's checks, most of them done and one
 * stuck, with an
 * exception asked for it. Made once, so re-seeding never brings one back as it was.
 */
import { readinessOf } from "@ampm/core";

import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

const MINUTE_MS = 60_000;

/** The Sangeet's checks as far as they are; the rest of AMPM's list is still open. */
const DONE = ["Headcount sent", "Weather plan", "Transfers named", "Performance order"];
const STUCK = { title: "Fire permit", reason: "The fire officer comes on Monday at 11" };
/** What the team asks a Super Admin meanwhile. */
const ASKED = {
  exceptionStatus: "asked",
  exceptionReason: "The fire officer can’t come before the function",
  exceptionCover: "Six extinguishers and a fire marshal of the hotel",
} as const;

interface TemplateItem {
  readonly title: string;
  readonly isRequired: boolean;
  readonly ownerName: string | null;
  readonly minutesBefore: number | null;
}

/** One check of the template, as far as this wedding is with it. */
function seeded(item: TemplateItem, position: number, leadUserId: string, now: Date) {
  const isStuck = item.title === STUCK.title;
  const isDone = DONE.includes(item.title);
  const completedAt = new Date(now.getTime() - (position + 1) * 90 * MINUTE_MS);
  const exceptionUntil = new Date(now.getTime() + 7 * 24 * 60 * MINUTE_MS);
  const asked = { ...ASKED, exceptionUntil, exceptionAskedBy: leadUserId, exceptionAskedAt: now };
  return {
    ...item,
    position,
    ...(item.ownerName === null ? { ownerUserId: leadUserId } : {}),
    ...(isStuck ? { status: "blocked" as const, blockedReason: STUCK.reason, ...asked } : {}),
    ...(isDone ? { status: "done" as const, completedAt, completedBy: leadUserId } : {}),
    createdBy: leadUserId,
  };
}

/** Seeds them; run after the wedding's functions. */
export async function seedWeddingReadiness(
  prisma: PrismaClient,
  { projectId, leadUserId }: SeedWedding,
): Promise<void> {
  if ((await prisma.checklist.count({ where: { projectId } })) > 0) return;
  const [template, sangeet] = await Promise.all([
    prisma.checklistTemplate.findUnique({ where: { templateKey: "function_readiness" } }),
    prisma.weddingFunction.findFirst({ where: { projectId, name: "Sangeet", deletedAt: null } }),
  ]);
  if (!template || !sangeet) return;
  const now = new Date();
  const items = (template.itemsJson as unknown as readonly TemplateItem[]).map((item, position) =>
    seeded(item, position, leadUserId, now),
  );
  const list = {
    projectId,
    functionId: sangeet.id,
    templateId: template.id,
    createdBy: leadUserId,
  };
  await prisma.checklist.create({
    data: { ...list, entityType: "function", items: { create: items } },
  });
  const standing = items.map(({ isRequired, ...item }) => ({
    isRequired,
    status: item.status ?? ("pending" as const),
    isExcepted: false,
  }));
  await prisma.weddingFunction.update({
    where: { id: sangeet.id },
    data: { readinessStatus: readinessOf(standing) },
  });
}

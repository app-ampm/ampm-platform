/*
 * What the guests of Rhea's wedding will eat (module L, D-378): the dinner after the pheras, which is with the family
 * for the second time; a haldi brunch they agreed to; and the chaat at the mehendi, which is still the team's own. Each
 * is made once, so re-seeding never undoes what was done with it since.
 */
import { randomUUID } from "node:crypto";

import type { MenuCourses } from "@ampm/core";

import type { MenuServiceStyle, MenuStatus, PrismaClient } from "../src/generated/prisma/client.js";
import {
  HALDI_BRUNCH,
  MEHENDI_CHAAT,
  WEDDING_DINNER,
  WEDDING_DINNER_AGAIN,
} from "../src/modules/demo/sample-menu-dishes.js";
import { toDishRows } from "../src/modules/menus/menu-dishes.js";
import { ago, askFamily, type SeedShown } from "./seed-shown-versions.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedVersion extends SeedShown {
  readonly summary: string;
  readonly courses: MenuCourses;
}

interface SeedMenu {
  readonly title: string;
  /** The kind of function it is for. */
  readonly on: string;
  readonly serviceStyle: MenuServiceStyle;
  readonly status: MenuStatus;
  readonly platePrice: number;
  readonly versions: readonly SeedVersion[];
}

const MENUS: readonly SeedMenu[] = [
  {
    title: "Wedding dinner",
    on: "ceremony",
    serviceStyle: "mixed",
    status: "review",
    platePrice: 3400,
    versions: [
      {
        summary: "Rajasthani and Punjabi, for both families.",
        status: "superseded",
        courses: WEDDING_DINNER,
        shared: 11,
        said: ["revision_requested", 8, "No onion in the kadhi, please, and one more sweet"],
      },
      {
        summary: "The kadhi without onion, and malpua in place of the jalebi.",
        status: "shared",
        courses: WEDDING_DINNER_AGAIN,
        shared: 1,
      },
    ],
  },
  {
    title: "Haldi brunch",
    on: "haldi",
    serviceStyle: "live_counters",
    status: "approved",
    platePrice: 1450,
    versions: [
      {
        summary: "Light, and easy to eat standing up.",
        status: "approved",
        courses: HALDI_BRUNCH,
        shared: 20,
        said: ["approved", 18, "Perfect for the morning."],
      },
    ],
  },
  {
    title: "Chaat at the mehendi",
    on: "mehendi",
    serviceStyle: "live_counters",
    status: "draft",
    platePrice: 950,
    versions: [{ summary: "Three counters by the lake.", status: "draft", courses: MEHENDI_CHAAT }],
  },
];

/** Seeds them; run after the wedding's functions. */
export async function seedWeddingMenus(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, leadUserId: createdBy, clientUserId } = wedding;
  // Who runs the wedding sends its menus: the design team, who send the rest, only read them.
  const asking = { ...wedding, staffUserId: createdBy };
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, functionType: { select: { typeKey: true } } },
  });
  for (const { on, versions, ...said } of MENUS) {
    const functionId = functions.find(({ functionType }) => functionType.typeKey === on)?.id;
    if (!functionId) continue;
    if ((await prisma.menu.count({ where: { projectId, title: said.title } })) > 0) continue;
    const clientVisible = versions.some(({ shared }) => shared !== undefined);
    const { id: menuId } = await prisma.menu.create({
      data: { projectId, functionId, ...said, clientVisible, createdBy },
      select: { id: true },
    });
    for (const [index, version] of versions.entries()) {
      const [id, versionNumber] = [randomUUID(), index + 1];
      const about = { recordType: "menu_version", recordId: id, versionNumber } as const;
      const asked = await askFamily(prisma, asking, about, version);
      const answered = version.said && {
        decidedAt: ago(version.said[1]),
        decidedBy: clientUserId,
      };
      const { summary, status, courses } = version;
      const made = { id, menuId, versionNumber, summary, status, createdBy };
      const dishes = { create: toDishRows(courses) };
      await prisma.menuVersion.create({ data: { ...made, ...asked, ...answered, dishes } });
    }
  }
}

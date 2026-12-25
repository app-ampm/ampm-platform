import type { MenuCourses, MenuServiceStyle } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { toDishRows } from "../menus/menu-dishes.js";
import { DEMO_USER } from "./demo-baseline.js";
import { askSample, type SampleShown } from "./sample-asks.js";
import {
  HALDI_BRUNCH,
  MEHENDI_CHAAT,
  WEDDING_DINNER,
  WEDDING_DINNER_AGAIN,
} from "./sample-menu-dishes.js";

/*
 * What is served at the sample wedding (D-380, permission-matrix §6): the wedding dinner, which waits for the family's
 * answer for the second time, a brunch they agreed to, and chaat they asked to have changed. Nobody cooks it, and it
 * has no price.
 */

const id = (last: string): string => `0192f3a0-7d3e-7b1a-9c2f-0000000009${last}`;

interface SampleVersion extends SampleShown {
  /** The last two digits of its id; its approval's is the one after it. */
  readonly last: number;
  readonly summary: string;
  readonly courses: MenuCourses;
}

interface SampleMenu {
  readonly last: string;
  readonly title: string;
  readonly on: "ceremony" | "haldi" | "mehendi";
  readonly serviceStyle: MenuServiceStyle;
  readonly status: "review" | "approved" | "draft";
  readonly versions: readonly SampleVersion[];
}

const MENUS: readonly SampleMenu[] = [
  {
    last: "01",
    title: "Wedding dinner",
    on: "ceremony",
    serviceStyle: "mixed",
    status: "review",
    versions: [
      {
        last: 10,
        summary: "Rajasthani and Punjabi, for both families.",
        status: "superseded",
        courses: WEDDING_DINNER,
        shared: 11,
        said: ["revision_requested", 8, "No onion in the kadhi, please, and one more sweet"],
      },
      {
        last: 12,
        summary: "The kadhi without onion, and malpua in place of the jalebi.",
        status: "shared",
        courses: WEDDING_DINNER_AGAIN,
        shared: 1,
      },
    ],
  },
  {
    last: "02",
    title: "Haldi brunch",
    on: "haldi",
    serviceStyle: "live_counters",
    status: "approved",
    versions: [
      {
        last: 20,
        summary: "Light, and easy to eat standing up.",
        status: "approved",
        courses: HALDI_BRUNCH,
        shared: 20,
        said: ["approved", 18, "Perfect for the morning."],
      },
    ],
  },
  {
    last: "03",
    title: "Chaat at the mehendi",
    on: "mehendi",
    serviceStyle: "live_counters",
    status: "draft",
    versions: [
      {
        last: 30,
        summary: "Three counters by the fountain.",
        status: "revision_requested",
        courses: MEHENDI_CHAAT,
        shared: 5,
        said: ["revision_requested", 4, "Could there be something for the children?"],
      },
    ],
  },
];

/** The slice of a Prisma client these are written through: the full client (seed) or a transaction. */
export type SampleMenuWriter = Pick<
  Prisma.TransactionClient,
  "approval" | "menu" | "menuItem" | "menuVersion"
>;

/** Takes them off, before the questions they were and the functions they are for; the count of what went. */
export async function clearSampleMenus(db: SampleMenuWriter, projectId: string): Promise<number> {
  const project = { id: projectId, isDemo: true };
  await db.menuItem.deleteMany({ where: { version: { menu: { project } } } });
  await db.menuVersion.deleteMany({ where: { menu: { project } } });
  return (await db.menu.deleteMany({ where: { project } })).count;
}

/** Writes them, with days that are always a little while ago; how many it wrote. */
export async function writeSampleMenus(
  db: SampleMenuWriter,
  projectId: string,
  functionIds: ReadonlyMap<string, string>,
  now: Date,
): Promise<number> {
  const by = { createdBy: DEMO_USER.id };
  for (const { last, on, versions, ...menu } of MENUS) {
    const functionId = functionIds.get(on);
    if (!functionId) throw new Error(`sample wedding: there is no ${on}`);
    const menuId = id(last);
    await db.menu.create({
      data: { id: menuId, projectId, functionId, ...menu, clientVisible: true, ...by },
    });
    for (const [index, version] of versions.entries()) {
      const [versionId, versionNumber] = [id(String(version.last)), index + 1];
      const about = { recordType: "menu_version", recordId: versionId, versionNumber } as const;
      const question = { id: id(String(version.last + 1)), projectId, ...about };
      const asked = await askSample(db, question, version, now);
      const made = { id: versionId, menuId, versionNumber, summary: version.summary };
      const dishes = { create: toDishRows(version.courses) };
      await db.menuVersion.create({ data: { ...made, ...asked, dishes, ...by } });
    }
  }
  return MENUS.length;
}

import { Injectable } from "@nestjs/common";
import type { MenuServiceStyle, MenuStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { VERSION_SELECT } from "../shown-versions/version.types.js";

const MENU_FIELDS = {
  id: true,
  projectId: true,
  functionId: true,
  title: true,
  serviceStyle: true,
  catererAssignmentId: true,
  platePrice: true,
  budgetLineId: true,
  status: true,
  clientVisible: true,
  updatedAt: true,
  weddingFunction: {
    select: {
      id: true,
      name: true,
      functionDate: true,
      status: true,
      deletedAt: true,
      functionType: { select: { typeKey: true } },
    },
  },
  caterer: { select: { id: true, vendor: { select: { name: true } } } },
  budgetLine: { select: { id: true, title: true, side: true, deletedAt: true } },
} as const satisfies Prisma.MenuSelect;

const NEWEST_FIRST = {
  where: { deletedAt: null },
  orderBy: { versionNumber: "desc" },
} as const satisfies Prisma.Menu$versionsArgs;

const DISHES = {
  orderBy: { sortOrder: "asc" },
  select: {
    course: true,
    name: true,
    description: true,
    food: true,
    marks: true,
    isLiveCounter: true,
  },
} as const satisfies Prisma.MenuVersion$dishesArgs;

/** A menu of the list: how many dishes each version has, and none of them. */
const LISTED_SELECT = {
  ...MENU_FIELDS,
  versions: {
    ...NEWEST_FIRST,
    select: { ...VERSION_SELECT, _count: { select: { dishes: true } } },
  },
} as const satisfies Prisma.MenuSelect;

const MENU_SELECT = {
  ...MENU_FIELDS,
  versions: { ...NEWEST_FIRST, select: { ...VERSION_SELECT, dishes: DISHES } },
} as const satisfies Prisma.MenuSelect;

export type ListedMenuRow = Prisma.MenuGetPayload<{ select: typeof LISTED_SELECT }>;
/** A menu with every version of it that stands, the newest first, and their dishes. */
export type MenuRow = Prisma.MenuGetPayload<{ select: typeof MENU_SELECT }>;
export type MenuVersionRow = MenuRow["versions"][number];

/** What a menu says of itself, as it is stored: the price in rupees, to the paisa. */
export interface MenuData {
  readonly title: string;
  readonly functionId: string;
  readonly serviceStyle: MenuServiceStyle;
  readonly catererAssignmentId: string | null;
  readonly platePrice: string | null;
  readonly budgetLineId: string | null;
}

/** What its versions make of a menu. */
interface MenuPlace {
  readonly status: MenuStatus;
  readonly clientVisible: boolean;
}

type Tx = Prisma.TransactionClient;

/** Queries on `menus`. The caller has shown that it reaches the wedding. */
@Injectable()
export class MenusRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every menu of a wedding, those put away included, the soonest function first. */
  list(projectId: string): Promise<ListedMenuRow[]> {
    return this.prisma.menu.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [
        { weddingFunction: { functionDate: "asc" } },
        { weddingFunction: { startTime: { sort: "asc", nulls: "last" } } },
        { id: "asc" },
      ],
      select: LISTED_SELECT,
    });
  }

  /** Those of a wedding that its family can look at. */
  shown(projectId: string): Promise<ListedMenuRow[]> {
    return this.prisma.menu.findMany({
      where: { projectId, clientVisible: true, deletedAt: null },
      orderBy: { id: "asc" },
      select: LISTED_SELECT,
    });
  }

  find(
    where: { readonly id: string; readonly projectId: string; readonly clientVisible?: true },
    tx: Tx = this.prisma,
  ): Promise<MenuRow | null> {
    return tx.menu.findFirst({ where: { ...where, deletedAt: null }, select: MENU_SELECT });
  }

  /** The menu a version is of. */
  ofVersion(versionId: string, tx: Tx = this.prisma): Promise<MenuRow | null> {
    return tx.menu.findFirst({
      where: { versions: { some: { id: versionId, deletedAt: null } }, deletedAt: null },
      select: MENU_SELECT,
    });
  }

  /** The menus of these versions, by the version, for a list of approvals. */
  named(versionIds: readonly string[]) {
    return this.prisma.menuVersion.findMany({
      where: { id: { in: [...versionIds] }, deletedAt: null },
      select: { id: true, menu: { select: { id: true, title: true } } },
    });
  }

  /** Those of the wedding, or of one function of it, that are worked on or stand, and who began each. */
  standing(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<{ readonly title: string; readonly createdBy: string | null }[]> {
    return tx.menu.findMany({
      where: {
        projectId,
        status: { not: "closed" },
        deletedAt: null,
        ...(functionId !== null && { functionId }),
      },
      orderBy: { id: "asc" },
      select: { title: true, createdBy: true },
    });
  }

  /** Holds a menu still until the transaction ends. */
  async lock(id: string, tx: Tx): Promise<void> {
    await tx.$queryRaw`SELECT id FROM menus WHERE id = ${id}::uuid FOR UPDATE`;
  }

  count(projectId: string, tx: Tx): Promise<number> {
    return tx.menu.count({ where: { projectId, deletedAt: null } });
  }

  async create(projectId: string, data: MenuData, actorId: string, tx: Tx): Promise<string> {
    const { id } = await tx.menu.create({
      data: { projectId, ...data, createdBy: actorId, updatedBy: actorId },
      select: { id: true },
    });
    return id;
  }

  async update(
    id: string,
    patch: Partial<MenuData & MenuPlace> & { readonly deletedAt?: Date },
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.menu.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }
}

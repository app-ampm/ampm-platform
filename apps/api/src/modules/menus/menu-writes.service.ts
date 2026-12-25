import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";
import { isVersionSeen, menuStanding } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import type { HeldVersions } from "../shown-versions/version.types.js";
import { MenusRepository, type MenuRow } from "./menus.repository.js";

type Tx = Prisma.TransactionClient;

/** One menu on one wedding. */
export interface MenuAt {
  readonly projectId: string;
  readonly menuId: string;
}

/** One version of it. */
export interface VersionAt extends MenuAt {
  readonly versionId: string;
}

/** A menu held still by the transaction that changes it. */
export interface HeldMenu {
  readonly projectId: string;
  readonly menu: MenuRow;
  readonly tx: Tx;
}

const PUT_AWAY = "This menu was put away. Bring it back first.";

/** Refuses new work on a menu that was put away. */
export function assertInUse({ status }: Pick<MenuRow, "status">): void {
  if (status === "closed") throw errors.conflict(PUT_AWAY);
}

/** Its versions, held with it. */
export const versionsOf = ({ projectId, menu, tx }: HeldMenu): HeldVersions => ({
  projectId,
  versions: menu.versions,
  tx,
});

/**
 * What every change of a menu goes through: the wedding is open and in reach, and it and the menu are held until the
 * change is saved, in that order, as a family's answer is. Where the menu then stands is never said by the change: it
 * is read off its versions.
 */
@Injectable()
export class MenuWrites {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly menus: MenusRepository,
    private readonly audit: AuditService,
  ) {}

  async on<T>(
    principal: Principal,
    access: Access,
    at: MenuAt,
    change: (held: HeldMenu) => Promise<T>,
  ): Promise<T> {
    await this.records.requireOpen(principal, access, at.projectId);
    return this.prisma.$transaction(async (tx) => change(await this.hold(at, tx)));
  }

  /** The same inside a transaction of somebody else's, such as the one that saves the family's answer. */
  async hold({ projectId, menuId: id }: MenuAt, tx: Tx): Promise<HeldMenu> {
    await this.records.hold(projectId, tx);
    await this.menus.lock(id, tx);
    const menu = await this.menus.find({ id, projectId }, tx);
    if (!menu) throw errors.notFound();
    return { projectId, menu, tx };
  }

  /** Puts the menu where its versions now have it, and shows it to the family or not. */
  async stand({ projectId, menu: { id }, tx }: HeldMenu, actorId: string): Promise<void> {
    const menu = await this.menus.find({ id, projectId }, tx);
    if (!menu) throw errors.notFound();
    const status = menuStanding(menu.versions);
    const clientVisible = menu.versions.some(isVersionSeen);
    await this.menus.update(id, { status, clientVisible }, actorId, tx);
  }

  /** Every change of a menu or a version is written down (permission-matrix §9). */
  async record(
    { projectId, tx }: Pick<HeldMenu, "projectId" | "tx">,
    entityType: "menu" | "menu_version",
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType, projectId, ...event }, tx);
  }
}

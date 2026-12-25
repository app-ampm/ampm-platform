import { Injectable, type OnModuleInit } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import {
  ApprovalRegistry,
  type ApprovalOutcome,
  type ApprovalRecord,
  type ApprovalSubject,
} from "../approvals/approval-registry.js";
import { VersionSharing } from "../shown-versions/version-sharing.service.js";
import { versionIn } from "../shown-versions/version.types.js";
import { LATE, VERSION } from "./menu-keys.js";
import { MenuNotices } from "./menu-notices.js";
import { MenuVersionsRepository } from "./menu-versions.repository.js";
import { MenuWrites, versionsOf, type HeldMenu } from "./menu-writes.service.js";
import { MenusRepository, type MenuRow } from "./menus.repository.js";
import { isFunctionOff } from "./menus.view.js";

type Tx = Prisma.TransactionClient;

/**
 * A version of a menu as something a wedding's family approves (AC-11.1, D-378): what it is called, when it takes no
 * answer, and what the answer does to it. A yes settles its dishes. It says nothing of what a plate costs, and gives
 * the hotel no number: that is asked and answered elsewhere.
 */
@Injectable()
export class MenuApprovalSubject implements ApprovalSubject, OnModuleInit {
  readonly recordType = VERSION;
  readonly late = LATE;

  constructor(
    private readonly registry: ApprovalRegistry,
    private readonly menus: MenusRepository,
    private readonly writes: MenuWrites,
    private readonly table: MenuVersionsRepository,
    private readonly versions: VersionSharing,
    private readonly notices: MenuNotices,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  async describe(recordIds: readonly string[]): Promise<ReadonlyMap<string, ApprovalRecord>> {
    const rows = await this.menus.named(recordIds);
    return new Map(
      rows.map(({ id, menu }) => [
        id,
        {
          title: menu.title,
          hotel: null,
          pictureUrl: null,
          amount: null,
          opens: { entityType: "menu", entityId: menu.id },
        },
      ]),
    );
  }

  /** A menu can be decided on until the day it is served. */
  async lastDay(recordId: string): Promise<Date> {
    const { weddingFunction } = await this.require(recordId);
    return weddingFunction.functionDate;
  }

  async assertAnswerable(recordId: string): Promise<void> {
    const menu = await this.require(recordId);
    if (versionIn(menu.versions, recordId).status !== "shared" || isFunctionOff(menu)) {
      throw errors.conflict("AMPM is no longer asking about this menu");
    }
  }

  /** The wedding and then the menu, as every change of it is made: a yes also ends the yes before it. */
  async prepare(recordId: string, tx: Tx): Promise<void> {
    await this.hold(recordId, tx);
  }

  async settle(outcome: ApprovalOutcome, tx: Tx): Promise<void> {
    const held = await this.hold(outcome.recordId, tx);
    await this.versions.settle(this.table, versionsOf(held), outcome);
    await this.writes.stand(held, outcome.recordedBy ?? outcome.approverUserId);
  }

  async announce({ recordId, recordedBy, requestedByUserId }: ApprovalOutcome): Promise<void> {
    const menu = await this.menus.ofVersion(recordId);
    if (menu) await this.notices.answered(menu, { recordedBy, askedBy: requestedByUserId });
  }

  private async hold(versionId: string, tx: Tx): Promise<HeldMenu> {
    const { projectId, id: menuId } = await this.require(versionId, tx);
    return this.writes.hold({ projectId, menuId }, tx);
  }

  private async require(versionId: string, tx?: Tx): Promise<MenuRow> {
    const menu = await this.menus.ofVersion(versionId, tx);
    if (!menu) throw errors.notFound();
    return menu;
  }
}

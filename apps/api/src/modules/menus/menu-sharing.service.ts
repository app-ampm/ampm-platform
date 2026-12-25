import { Injectable } from "@nestjs/common";
import { errors, type MenuDetail, type VersionShareRequest } from "@ampm/core";
import { canCloseMenu, canReopenMenu } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ApprovalNotices } from "../approvals/approval-notices.js";
import { ApprovalRequests } from "../approvals/approval-requests.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { VersionSharing } from "../shown-versions/version-sharing.service.js";
import { assertDraft, assertWaiting, versionIn } from "../shown-versions/version.types.js";
import { LATE, VERSION } from "./menu-keys.js";
import { MenuVersionsRepository } from "./menu-versions.repository.js";
import {
  assertInUse,
  MenuWrites,
  versionsOf,
  type HeldMenu,
  type MenuAt,
  type VersionAt,
} from "./menu-writes.service.js";
import { MenusRepository, type MenuRow, type MenuVersionRow } from "./menus.repository.js";
import { Menus } from "./menus.service.js";
import { isFunctionOff } from "./menus.view.js";

/** The draft that is about to be shown, or the 409 that says why it can't be. */
function assertShowable(menu: MenuRow, versionId: string): MenuVersionRow {
  assertInUse(menu);
  if (isFunctionOff(menu)) {
    throw errors.conflict(
      `${menu.weddingFunction.name} no longer goes ahead, so its menu can’t be shared`,
    );
  }
  const version = versionIn(menu.versions, versionId);
  assertDraft(version);
  if (version.dishes.length === 0) throw errors.conflict("Add the dishes first");
  return version;
}

/**
 * Showing a version to the family and taking it back, and putting a menu away (D-378). What that does to the versions
 * is `VersionSharing`'s; when a menu may be shown, and where it then stands, is said here.
 */
@Injectable()
export class MenuSharing {
  constructor(
    private readonly records: WeddingRecords,
    private readonly menus: Menus,
    private readonly rows: MenusRepository,
    private readonly writes: MenuWrites,
    private readonly table: MenuVersionsRepository,
    private readonly versions: VersionSharing,
    private readonly requests: ApprovalRequests,
    private readonly notices: ApprovalNotices,
  ) {}

  /** The family says yes to it before its function is held, whichever day AMPM asks for. */
  async share(
    principal: Principal,
    access: Access,
    at: VersionAt,
    { answerBy }: VersionShareRequest,
  ): Promise<MenuDetail> {
    const { projectId, menuId: id, versionId } = at;
    await this.records.require(principal, access, projectId);
    const menu = await this.rows.find({ id, projectId });
    if (!menu) throw errors.notFound();
    assertShowable(menu, versionId);
    const actorId = staffId(principal);
    const days = { answerBy, lastDay: menu.weddingFunction.functionDate, late: LATE };
    const terms = await this.requests.terms(projectId, VERSION, days);
    await this.writes.on(principal, access, at, async (held) => {
      const version = assertShowable(held.menu, versionId);
      await this.versions.show(this.table, versionsOf(held), version, { terms, actorId });
      await this.writes.stand(held, actorId);
    });
    await this.notices.askedTogether(projectId, [{ recordType: VERSION, recordId: versionId }]);
    return this.menus.detail(principal, at);
  }

  /** Takes back a version the family hasn't answered: they are asked no more, and see it no more. */
  async withdraw(principal: Principal, access: Access, at: VersionAt): Promise<MenuDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const version = versionIn(held.menu.versions, at.versionId);
      assertWaiting(version);
      await this.versions.takeBack(this.table, versionsOf(held), version, actorId);
      await this.writes.stand(held, actorId);
    });
    return this.menus.detail(principal, at);
  }

  /** Puts a menu away: the family sees nothing of it, and is asked nothing about it. */
  async close(principal: Principal, access: Access, at: MenuAt): Promise<MenuDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { projectId, menu, tx } = held;
      const { id, status, versions } = menu;
      if (!canCloseMenu(toPolicyPrincipal(principal), { projectId, status })) {
        throw errors.conflict("This menu was put away already");
      }
      const waiting = versions.find((version) => version.status === "shared");
      if (waiting) await this.versions.takeBack(this.table, versionsOf(held), waiting, actorId);
      await this.rows.update(id, { status: "closed", clientVisible: false }, actorId, tx);
      await this.recordPlace(held, "closed");
    });
    return this.menus.detail(principal, at);
  }

  /** Brings one back to where its versions have it, and to the family with whatever they were shown before. */
  async reopen(principal: Principal, access: Access, at: MenuAt): Promise<MenuDetail> {
    await this.writes.on(principal, access, at, async (held) => {
      const { projectId, menu } = held;
      if (!canReopenMenu(toPolicyPrincipal(principal), { projectId, status: menu.status })) {
        throw errors.conflict("This menu is in use already");
      }
      await this.writes.stand(held, staffId(principal));
      await this.recordPlace(held, "in_use");
    });
    return this.menus.detail(principal, at);
  }

  private recordPlace(held: HeldMenu, status: "closed" | "in_use"): Promise<void> {
    const { id, status: before } = held.menu;
    return this.writes.record(held, "menu", {
      action: "update",
      entityId: id,
      before: { status: before },
      after: { status },
    });
  }
}

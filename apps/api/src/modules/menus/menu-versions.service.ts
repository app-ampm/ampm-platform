import { Injectable } from "@nestjs/common";
import type { MenuDetail, MenuVersionCreateRequest, MenuVersionUpdateRequest } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { assertDraft, nextNumber, versionIn } from "../shown-versions/version.types.js";
import { toCourses } from "./menu-dishes.js";
import { MenuVersionsRepository } from "./menu-versions.repository.js";
import { assertInUse, MenuWrites, type MenuAt, type VersionAt } from "./menu-writes.service.js";
import { Menus } from "./menus.service.js";

/**
 * The versions of a menu while the team works on them (TW-35, D-378): one in the making at a time, which only the
 * team sees, and whose dishes can change or go until the family is shown it. Showing it is `MenuSharing`.
 */
@Injectable()
export class MenuVersions {
  constructor(
    private readonly menus: Menus,
    private readonly writes: MenuWrites,
    private readonly versions: MenuVersionsRepository,
  ) {}

  async create(
    principal: Principal,
    access: Access,
    at: MenuAt,
    { summary, courses }: MenuVersionCreateRequest,
  ): Promise<MenuDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { menu, tx } = held;
      assertInUse(menu);
      const said = { menuId: menu.id, versionNumber: nextNumber(menu.versions), summary };
      const id = await this.versions.create(said, actorId, tx);
      await this.versions.setDishes(id, courses, tx);
      const event = { action: "create", entityId: id, after: { ...said, courses } } as const;
      await this.writes.record(held, "menu_version", event);
      await this.writes.stand(held, actorId);
    });
    return this.menus.detail(principal, at);
  }

  async update(
    principal: Principal,
    access: Access,
    at: VersionAt,
    { summary, courses }: MenuVersionUpdateRequest,
  ): Promise<MenuDetail> {
    await this.writes.on(principal, access, at, async (held) => {
      assertInUse(held.menu);
      const version = versionIn(held.menu.versions, at.versionId);
      assertDraft(version);
      const before = { summary: version.summary, courses: toCourses(version) };
      const after = {
        summary: summary === undefined ? before.summary : summary,
        courses: courses ?? before.courses,
      };
      const row = { summary: after.summary };
      await this.versions.update(version.id, row, staffId(principal), held.tx);
      if (courses) await this.versions.setDishes(version.id, courses, held.tx);
      const event = { action: "update", entityId: version.id, before, after } as const;
      await this.writes.record(held, "menu_version", event);
    });
    return this.menus.detail(principal, at);
  }

  /** Takes off a draft. Its number is free again: the family never saw it. */
  async remove(principal: Principal, access: Access, at: VersionAt): Promise<MenuDetail> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { menu, tx } = held;
      assertInUse(menu);
      const version = versionIn(menu.versions, at.versionId);
      assertDraft(version);
      const { id, versionNumber, summary } = version;
      await this.versions.update(id, { deletedAt: new Date() }, actorId, tx);
      await this.writes.record(held, "menu_version", {
        action: "delete",
        entityId: id,
        before: { menuId: menu.id, versionNumber, summary, courses: toCourses(version) },
      });
      await this.writes.stand(held, actorId);
    });
    return this.menus.detail(principal, at);
  }
}

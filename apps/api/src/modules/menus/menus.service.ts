import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_WEDDING_MENUS,
  type MenuCreateRequest,
  type MenuDetail,
  type MenuList,
  type MenuUpdateRequest,
  type RecordRemoved,
} from "@ampm/core";
import { budgetReach, isVersionSeen, menuExtras } from "@ampm/policy";

import { moneyToDecimalString } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { GuestStandings } from "../guests/guest-standings.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { forTheTeam } from "../shown-versions/team-version.view.js";
import { MenuChecks } from "./menu-checks.service.js";
import { assertInUse, MenuWrites, type MenuAt } from "./menu-writes.service.js";
import { MenusRepository, type MenuData, type MenuRow } from "./menus.repository.js";
import { asSent, toMenu, toMenuItem, type Beside } from "./menus.view.js";

const toData = ({ catererId, platePrice, ...said }: MenuCreateRequest): MenuData => ({
  ...said,
  catererAssignmentId: catererId,
  platePrice: platePrice && moneyToDecimalString(platePrice),
});

/** Refuses to move a menu to another function once the family was shown it: they said yes to one for that evening. */
function assertMovable({ versions }: MenuRow): void {
  if (versions.some(isVersionSeen)) {
    throw errors.conflict(
      "The family was shown this menu for its function. Start another for this one",
    );
  }
}

/**
 * What is served at a wedding's functions (TW-35, AC-11.1, D-378): which function each menu is for, how it is served,
 * who cooks and what a plate costs. How many come is counted from the guests' answers whenever a menu is read, so it
 * is never older than they are. Where a menu stands is its versions' to say (`MenuWrites.stand`), and they are
 * `MenuVersions`.
 */
@Injectable()
export class Menus {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly menus: MenusRepository,
    private readonly checks: MenuChecks,
    private readonly writes: MenuWrites,
    private readonly standings: GuestStandings,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<MenuList> {
    await this.records.require(principal, access, projectId);
    const [rows, beside] = await Promise.all([
      this.menus.list(projectId),
      this.beside(principal, projectId),
    ]);
    const items = forTheTeam(rows, ({ status }) => status === "closed");
    return { items: items.map((row) => toMenuItem(row, beside)) };
  }

  async one(principal: Principal, access: Access, at: MenuAt): Promise<MenuDetail> {
    await this.records.require(principal, access, at.projectId);
    return this.detail(principal, at);
  }

  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    request: MenuCreateRequest,
  ): Promise<MenuDetail> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const data = toData(request);
    const menuId = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if ((await this.menus.count(projectId, tx)) >= MAX_WEDDING_MENUS) {
        throw errors.conflict(`A wedding keeps ${MAX_WEDDING_MENUS} menus at most`);
      }
      const { platePrice, budgetLineId, ...named } = data;
      // One begun without a price says nothing about the budget.
      const priced = { ...(platePrice && { platePrice }), ...(budgetLineId && { budgetLineId }) };
      await this.checks.assert(principal, { projectId, tx }, { ...named, ...priced });
      const id = await this.menus.create(projectId, data, actorId, tx);
      const event = { action: "create", entityId: id, after: request } as const;
      await this.writes.record({ projectId, tx }, "menu", event);
      return id;
    });
    return this.detail(principal, { projectId, menuId });
  }

  async update(
    principal: Principal,
    access: Access,
    at: MenuAt,
    request: MenuUpdateRequest,
  ): Promise<MenuDetail> {
    await this.writes.on(principal, access, at, async (held) => {
      const { menu, projectId, tx } = held;
      assertInUse(menu);
      const before = asSent(menu);
      const after = { ...before, ...request };
      const data = toData(after);
      const isMoved = after.functionId !== before.functionId;
      if (isMoved) assertMovable(menu);
      await this.checks.assert(
        principal,
        { projectId, tx },
        {
          ...(isMoved && { functionId: data.functionId }),
          ...(request.catererId !== undefined && {
            catererAssignmentId: data.catererAssignmentId,
          }),
          ...(request.platePrice !== undefined && { platePrice: data.platePrice }),
          ...(request.budgetLineId !== undefined && { budgetLineId: data.budgetLineId }),
        },
      );
      await this.menus.update(menu.id, data, staffId(principal), tx);
      const event = { action: "update", entityId: menu.id, before, after } as const;
      await this.writes.record(held, "menu", event);
    });
    return this.detail(principal, at);
  }

  /** Takes off a menu the family was never shown. One they saw is put away instead, and kept. */
  async remove(principal: Principal, access: Access, at: MenuAt): Promise<RecordRemoved> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { menu, tx } = held;
      if (menu.versions.some(({ status }) => status !== "draft")) {
        throw errors.conflict("The family was shown this menu. Put it away instead.");
      }
      await this.menus.update(menu.id, { deletedAt: new Date() }, actorId, tx);
      const event = { action: "delete", entityId: menu.id, before: asSent(menu) } as const;
      await this.writes.record(held, "menu", event);
    });
    return { id: at.menuId };
  }

  /** The menu with every version of it; the caller has shown that it reaches the wedding. */
  async detail(principal: Principal, { projectId, menuId: id }: MenuAt): Promise<MenuDetail> {
    const [row, beside] = await Promise.all([
      this.menus.find({ id, projectId }),
      this.beside(principal, projectId),
    ]);
    if (!row) throw errors.notFound();
    return toMenu(row, beside);
  }

  /** What this person reads beside the dishes; the numbers are counted only for whoever may read them. */
  private async beside(principal: Principal, projectId: string): Promise<Beside> {
    const reader = toPolicyPrincipal(principal);
    const extras = menuExtras(reader, projectId);
    const counted = extras.numbers ? await this.standings.onWedding(projectId) : [];
    return {
      extras,
      budget: budgetReach(reader, "read", projectId),
      numbers: new Map(counted.map((headcount) => [headcount.id, headcount])),
    };
  }
}

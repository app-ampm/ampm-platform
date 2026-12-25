import { Injectable } from "@nestjs/common";
import { errors, type ClientMenuDetail, type ClientMenuList } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ClientApprovalsService } from "../approvals/client-approvals.service.js";
import { ClientGuestsService } from "../guests/family/client-guests.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { SAMPLE_LEAD } from "../projects/sample-team.js";
import { forTheFamily, inTheSample } from "../shown-versions/shown-version.view.js";
import { toClientMenu, toClientMenuItem, toShown } from "./client-menus.view.js";
import type { MenuAt } from "./menu-writes.service.js";
import { MenusRepository } from "./menus.repository.js";

/**
 * The menus a family was shown (CP-34, AC-09.1, D-380): every version of each that AMPM did not take back, dish by
 * dish, with what they said. Everyone on the wedding reads them; those AMPM lets approve for it answer, through the
 * approval that comes with the version. One they were shown nothing of, or that was put away, is the 404 of one that is
 * not there, and so is another family's wedding. A demo prospect reads the sample wedding's (permission-matrix §6).
 */
@Injectable()
export class ClientMenus {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly menus: MenusRepository,
    private readonly guests: ClientGuestsService,
    private readonly approvals: ClientApprovalsService,
  ) {}

  async list(principal: Principal, projectId: string): Promise<ClientMenuList> {
    await this.weddings.requireOwn(principal, projectId);
    const rows = await this.menus.shown(projectId);
    const items = rows.flatMap((row) => {
      const shown = toShown(row);
      return (shown && toClientMenuItem(shown)) ?? [];
    });
    if (principal.type !== "demo") return { items: forTheFamily(items) };
    const sample = items.map((item) => ({
      ...item,
      current: inTheSample(item.current, SAMPLE_LEAD),
    }));
    return { items: forTheFamily(sample) };
  }

  async get(principal: Principal, { projectId, menuId: id }: MenuAt): Promise<ClientMenuDetail> {
    await this.weddings.requireOwn(principal, projectId);
    const row = await this.menus.find({ id, projectId, clientVisible: true });
    const shown = row && toShown(row);
    if (!shown) throw errors.notFound();
    const [coming, approval] = await Promise.all([
      this.guests.comingTo(projectId, shown.menu.functionId),
      this.approvals.about(principal, shown.current.row.approvalId),
    ]);
    const menu = toClientMenu(shown, { coming, approval });
    if (principal.type !== "demo") return menu;
    return { ...menu, versions: menu.versions.map((version) => inTheSample(version, SAMPLE_LEAD)) };
  }
}

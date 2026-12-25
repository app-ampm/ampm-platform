import { Module } from "@nestjs/common";

import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { BudgetModule } from "../budget/budget.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { GuestsModule } from "../guests/guests.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ShownVersionsModule } from "../shown-versions/shown-versions.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { ClientMenusController } from "./client-menus.controller.js";
import { ClientMenus } from "./client-menus.service.js";
import { MenuApprovalSubject } from "./menu-approval-subject.js";
import { MenuChecks } from "./menu-checks.service.js";
import { MenuNotices } from "./menu-notices.js";
import { MenuSharing } from "./menu-sharing.service.js";
import { MenuVersionsController } from "./menu-versions.controller.js";
import { MenuVersionsRepository } from "./menu-versions.repository.js";
import { MenuVersions } from "./menu-versions.service.js";
import { MenuWrites } from "./menu-writes.service.js";
import { MenusController } from "./menus.controller.js";
import { MenusRepository } from "./menus.repository.js";
import { Menus } from "./menus.service.js";
import { GivenNumbersController } from "./numbers/given-numbers.controller.js";
import { GivenNumbersRepository } from "./numbers/given-numbers.repository.js";
import { GivenNumbersService } from "./numbers/given-numbers.service.js";

/**
 * Module L — what is served at a wedding's functions, version by version (phase 3, D-378), behind the `guests`
 * feature switch, since a menu is read beside how many come. It owns `menus`, `menu_versions` and `menu_items`, and
 * under `numbers/` what the hotel was told to cook for (`menu_headcounts`, D-381). Those who come are the guests
 * module's, the vendors and the budget their own modules', and the family's answer the approvals module's, which this
 * one registers itself with.
 *
 * Only the review of large changes stands on it, to find the menus one touches.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    ProjectsModule,
    FunctionsModule,
    ApprovalsModule,
    ShownVersionsModule,
    VendorsModule,
    BudgetModule,
    GuestsModule,
  ],
  controllers: [
    MenusController,
    MenuVersionsController,
    ClientMenusController,
    GivenNumbersController,
  ],
  providers: [
    GuestsFeatureGuard,
    MenusRepository,
    MenuVersionsRepository,
    MenuChecks,
    MenuWrites,
    MenuNotices,
    Menus,
    MenuVersions,
    MenuSharing,
    MenuApprovalSubject,
    ClientMenus,
    GivenNumbersRepository,
    GivenNumbersService,
  ],
  exports: [MenusRepository],
})
export class MenusModule {}

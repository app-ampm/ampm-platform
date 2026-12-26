import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { BudgetModule } from "../budget/budget.module.js";
import { ChangesModule } from "../changes/changes.module.js";
import { ConsultancyModule } from "../consultancy/consultancy.module.js";
import { DesignsModule } from "../designs/designs.module.js";
import { GuestsModule } from "../guests/guests.module.js";
import { InvitationsModule } from "../invitations/invitations.module.js";
import { MenusModule } from "../menus/menus.module.js";
import { RoomsModule } from "../rooms/rooms.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ProductionModule } from "../production/production.module.js";
import { RosterModule } from "../roster/roster.module.js";
import { RunOfShowModule } from "../run-of-show/run-of-show.module.js";
import { ReadinessModule } from "../readiness/readiness.module.js";
import { TasksModule } from "../tasks/tasks.module.js";
import { TravelModule } from "../travel/travel.module.js";
import { VendorsModule } from "../vendors/vendors.module.js";
import { WeddingPaymentsModule } from "../wedding-payments/wedding-payments.module.js";
import { ChangeReads } from "./change-reads.service.js";
import { ChangeReviews } from "./change-reviews.service.js";
import { ChangesController } from "./changes.controller.js";
import { LeftOverChanges } from "./left-over-changes.service.js";
import { DayWork } from "./day-work.service.js";
import { TouchedWorkFinder } from "./touched-work.service.js";

/**
 * Module E — whom a wedding's large changes touch (phase 2 slice 3f, D-327). The module that makes a change
 * notes it (`ChangesModule`) and knows nothing more; this one stands on every module that has something a change
 * can touch, gives out the tasks to look again, and says who still has to. A module built later (the staff's
 * shifts) adds what is open of its own to `TouchedWorkFinder`. Nothing imports this one.
 */
@Module({
  imports: [
    PolicyModule,
    ChangesModule,
    ProjectsModule,
    FunctionsModule,
    TasksModule,
    BudgetModule,
    WeddingPaymentsModule,
    ConsultancyModule,
    VendorsModule,
    DesignsModule,
    InvitationsModule,
    GuestsModule,
    MenusModule,
    RoomsModule,
    TravelModule,
    ReadinessModule,
    ProductionModule,
    RunOfShowModule,
    RosterModule,
  ],
  controllers: [ChangesController],
  providers: [
    WeddingsFeatureGuard,
    DayWork,
    TouchedWorkFinder,
    ChangeReviews,
    LeftOverChanges,
    ChangeReads,
  ],
})
export class ChangeReviewsModule {}

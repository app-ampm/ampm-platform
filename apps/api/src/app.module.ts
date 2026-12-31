import { Module } from "@nestjs/common";

import { PlatformModule } from "./common/platform.module.js";
import { DbModule } from "./db/db.module.js";
import { JobsModule } from "./jobs/jobs.module.js";
import { StorageModule } from "./storage/storage.module.js";
import { ApprovalsModule } from "./modules/approvals/approvals.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { AdminModule } from "./modules/admin/admin.module.js";
import { AuditLogModule } from "./modules/admin/audit-log/audit-log.module.js";
import { ConfigModule } from "./modules/admin/config/config.module.js";
import { BackupCheckModule } from "./modules/admin/backup-check/backup-check.module.js";
import { DiskCheckModule } from "./modules/admin/disk-check/disk-check.module.js";
import { NotificationModule } from "./modules/admin/notification/notification.module.js";
import { KeyChangeModule } from "./modules/admin/key-change/key-change.module.js";
import { OldRowsModule } from "./modules/admin/old-rows/old-rows.module.js";
import { PartitionsModule } from "./modules/admin/partitions/partitions.module.js";
import { ChangeReviewsModule } from "./modules/change-reviews/change-reviews.module.js";
import { ClientRequestsModule } from "./modules/client-requests/client-requests.module.js";
import { ConsultancyModule } from "./modules/consultancy/consultancy.module.js";
import { CrmModule } from "./modules/crm/crm.module.js";
import { ServiceAgreementsModule } from "./modules/crm/service-agreements/service-agreements.module.js";
import { SubscriptionsModule } from "./modules/crm/subscriptions/subscriptions.module.js";
import { ChatModule } from "./modules/chat/chat.module.js";
import { DashboardModule } from "./modules/dashboard/dashboard.module.js";
import { DayPhoneModule } from "./modules/day-phone/day-phone.module.js";
import { DemoModule } from "./modules/demo/demo.module.js";
import { DesignsModule } from "./modules/designs/designs.module.js";
import { TravelModule } from "./modules/travel/travel.module.js";
import { WeddingFilesModule } from "./modules/wedding-files/wedding-files.module.js";
import { GuestCallsModule } from "./modules/guests/guest-calls.module.js";
import { GuestCheckInsModule } from "./modules/guests/guest-check-ins.module.js";
import { GuestLinksModule } from "./modules/guests/guest-links.module.js";
import { GuestMessagesModule } from "./modules/guests/guest-messages.module.js";
import { GuestsModule } from "./modules/guests/guests.module.js";
import { InvitationsModule } from "./modules/invitations/invitations.module.js";
import { MenusModule } from "./modules/menus/menus.module.js";
import { GuestDataModule } from "./modules/guest-data/guest-data.module.js";
import { RetentionModule } from "./modules/retention/retention.module.js";
import { IdentityDocumentsModule } from "./modules/identity-documents/identity-documents.module.js";
import { ProductionModule } from "./modules/production/production.module.js";
import { IncidentsModule } from "./modules/incidents/incidents.module.js";
import { AfterwardsModule } from "./modules/afterwards/afterwards.module.js";
import { ClosingModule } from "./modules/closing/closing.module.js";
import { FinalAccountModule } from "./modules/final-account/final-account.module.js";
import { LostPropertyModule } from "./modules/lost-property/lost-property.module.js";
import { RosterModule } from "./modules/roster/roster.module.js";
import { RunOfShowModule } from "./modules/run-of-show/run-of-show.module.js";
import { DayMovesModule } from "./modules/day-moves/day-moves.module.js";
import { ReadinessModule } from "./modules/readiness/readiness.module.js";
import { RoomsModule } from "./modules/rooms/rooms.module.js";
import { DocumentsModule } from "./modules/documents/documents.module.js";
import { HotelFormModule } from "./modules/hotels/hotel-form/hotel-form.module.js";
import { HotelsModule } from "./modules/hotels/hotels.module.js";
import { MediaModule } from "./modules/media/media.module.js";
import { PermissionSetsModule } from "./modules/admin/permission-sets/permission-sets.module.js";
import { RolesModule } from "./modules/admin/roles/roles.module.js";
import { StaffUsersModule } from "./modules/admin/staff-users/staff-users.module.js";
import { ErrorReportsModule } from "./modules/error-reports/error-reports.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { MetricsModule } from "./modules/metrics/metrics.module.js";
import { BudgetModule } from "./modules/budget/budget.module.js";
import { WeddingPaymentsModule } from "./modules/wedding-payments/wedding-payments.module.js";
import { FunctionsModule } from "./modules/functions/functions.module.js";
import { ProjectsModule } from "./modules/projects/projects.module.js";
import { ReportsModule } from "./modules/reports/reports.module.js";
import { TeamCalendarModule } from "./modules/team-calendar/team-calendar.module.js";
import { TasksModule } from "./modules/tasks/tasks.module.js";
import { VendorDeliveryModule } from "./modules/vendor-delivery/vendor-delivery.module.js";
import { VendorProposalsModule } from "./modules/vendor-proposals/vendor-proposals.module.js";
import { VendorsModule } from "./modules/vendors/vendors.module.js";
import { ProviderKeysModule } from "./common/provider-keys/provider-keys.module.js";
import { DeveloperModule } from "./modules/developer/developer.module.js";
import { AuditModule } from "./policy/audit.module.js";
import { PolicyModule } from "./policy/policy.module.js";

@Module({
  imports: [
    PlatformModule,
    DbModule,
    ProviderKeysModule,
    AuditModule,
    ConfigModule,
    JobsModule,
    StorageModule,
    PolicyModule,
    HealthModule,
    ErrorReportsModule,
    MetricsModule,
    AdminModule,
    AuthModule,
    NotificationModule,
    RolesModule,
    PermissionSetsModule,
    AuditLogModule,
    PartitionsModule,
    OldRowsModule,
    KeyChangeModule,
    BackupCheckModule,
    DiskCheckModule,
    DeveloperModule,
    StaffUsersModule,
    CrmModule,
    SubscriptionsModule,
    ServiceAgreementsModule,
    HotelsModule,
    HotelFormModule,
    MediaModule,
    DocumentsModule,
    ApprovalsModule,
    ConsultancyModule,
    ProjectsModule,
    FunctionsModule,
    BudgetModule,
    WeddingPaymentsModule,
    TasksModule,
    VendorsModule,
    VendorProposalsModule,
    VendorDeliveryModule,
    DesignsModule,
    InvitationsModule,
    GuestsModule,
    MenusModule,
    RoomsModule,
    IdentityDocumentsModule,
    TravelModule,
    ReadinessModule,
    DayMovesModule,
    ProductionModule,
    RunOfShowModule,
    RosterModule,
    IncidentsModule,
    LostPropertyModule,
    FinalAccountModule,
    ClosingModule,
    AfterwardsModule,
    DayPhoneModule,
    GuestLinksModule,
    GuestMessagesModule,
    GuestCallsModule,
    GuestCheckInsModule,
    GuestDataModule,
    RetentionModule,
    WeddingFilesModule,
    ChangeReviewsModule,
    ClientRequestsModule,
    DashboardModule,
    TeamCalendarModule,
    ReportsModule,
    DemoModule,
    ChatModule,
  ],
})
export class AppModule {}

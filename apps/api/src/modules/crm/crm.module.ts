import { Module } from "@nestjs/common";

import { BotCheckModule } from "../../common/bot-check/bot-check.module.js";
import { IdentityModule } from "../../identity/identity.module.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { AccountContactsController } from "./accounts/account-contacts.controller.js";
import { AccountContactsService } from "./accounts/account-contacts.service.js";
import { AccountInviteService } from "./accounts/account-invite.service.js";
import { ClientSignIns } from "./accounts/client-sign-ins.service.js";
import { AccountSuspensionRepository } from "./accounts/account-suspension.repository.js";
import { AccountSuspensionService } from "./accounts/account-suspension.service.js";
import { PortalWeddingController } from "./accounts/portal-wedding.controller.js";
import { PortalWeddingRepository } from "./accounts/portal-wedding.repository.js";
import { PortalWeddingService } from "./accounts/portal-wedding.service.js";
import { AccountsController } from "./accounts/accounts.controller.js";
import { AccountsRepository } from "./accounts/accounts.repository.js";
import { AccountsService } from "./accounts/accounts.service.js";
import { DemoAccountsRepository } from "./accounts/demo-accounts.repository.js";
import { DemoCarryOverService } from "./accounts/demo-carry-over.service.js";
import { DemoContactController } from "./leads/demo-contact.controller.js";
import { DemoContactService } from "./leads/demo-contact.service.js";
import { DemoArrivalHandler } from "./leads/demo-arrival.handler.js";
import { DemoEmails } from "./leads/demo-emails.js";
import { DemoOpener } from "./leads/demo-opener.js";
import { DemoOpening } from "./leads/demo-opening.service.js";
import { DemoRequestController } from "./leads/demo-request.controller.js";
import { DemoRequestLimits } from "./leads/demo-request-limits.js";
import { DemoRequestService } from "./leads/demo-request.service.js";
import { DemoRequestSweep } from "./leads/demo-request.sweep.js";
import { DemoRequestsRepository } from "./leads/demo-requests.repository.js";
import { EnquirySources } from "./leads/enquiry-sources.js";
import { SalesNotices } from "./leads/sales-notices.js";
import { HotelAssistanceDemoHandler } from "./leads/hotel-assistance-demo.handler.js";
import { LeadActivitiesRepository } from "./leads/lead-activities.repository.js";
import { LeadDemoController } from "./leads/lead-demo.controller.js";
import { LeadDemoService } from "./leads/lead-demo.service.js";
import { AccessHelpController } from "./leads/access-help.controller.js";
import { AccessHelpService } from "./leads/access-help.service.js";
import { LeadEnquiryService } from "./leads/lead-enquiry.service.js";
import { LeadMerger } from "./leads/lead-merger.js";
import { LeadReminderService } from "./leads/leads.reminder.service.js";
import { LeadWorkspaceController } from "./leads/lead-workspace.controller.js";
import { LeadWorkspaceService } from "./leads/lead-workspace.service.js";
import { LeadsController } from "./leads/leads.controller.js";
import { LeadsRepository } from "./leads/leads.repository.js";
import { LeadsService } from "./leads/leads.service.js";
import { LeadCounts } from "./leads/lead-counts.js";
import { LeadsRetention } from "./leads/leads.retention.js";
import { ReferenceDataController } from "./reference-data/reference-data.controller.js";
import { ReferenceDataRepository } from "./reference-data/reference-data.repository.js";
import { ReferenceDataService } from "./reference-data/reference-data.service.js";

/**
 * Module B — CRM. Feature 8.1 (lead capture): the public enquiry, the Sales workspace, the follow-up
 * reminder job and the funnel. Feature 8.2 (conversion): convert a lead into a client account with a
 * primary contact and a portal invite (minted through IdentityModule's kernel services). NotificationModule
 * delivers the Sales, reminder and invite notices; the job seam and the policy/audit kernel are global. The
 * public enquiry's bot check comes from BotCheckModule, shared with the hotel form (D-189 §7): the stub in
 * development/staging, a real siteverify provider in production (env.ts refuses the stub there, C1).
 * Subscriptions are feature 8.3. The demo opens by itself for whoever confirms their mobile or email on the website
 * (D-442), and Sales can open one by hand. A lead's demo (D-205) opens its login through IdentityModule and ends its
 * sessions through PolicyModule's SessionService; Convert carries a live demo over to the client (D-208).
 * The Super Admin or Finance suspends an account and lifts it (D-215), ending its logins' sessions.
 */
@Module({
  imports: [NotificationModule, IdentityModule, PolicyModule, BotCheckModule],
  controllers: [
    PortalWeddingController,
    LeadsController,
    LeadWorkspaceController,
    AccessHelpController,
    LeadDemoController,
    DemoRequestController,
    DemoContactController,
    AccountsController,
    AccountContactsController,
    ReferenceDataController,
  ],
  providers: [
    ReferenceDataRepository,
    ReferenceDataService,
    LeadsService,
    LeadWorkspaceService,
    LeadEnquiryService,
    AccessHelpService,
    LeadReminderService,
    LeadsRepository,
    LeadCounts,
    LeadsRetention,
    LeadActivitiesRepository,
    LeadMerger,
    LeadDemoService,
    DemoEmails,
    DemoOpener,
    DemoOpening,
    DemoRequestService,
    DemoRequestsRepository,
    DemoRequestLimits,
    DemoRequestSweep,
    DemoArrivalHandler,
    EnquirySources,
    SalesNotices,
    DemoContactService,
    DemoAccountsRepository,
    HotelAssistanceDemoHandler,
    AccountsService,
    DemoCarryOverService,
    AccountContactsService,
    AccountInviteService,
    ClientSignIns,
    AccountsRepository,
    AccountSuspensionService,
    AccountSuspensionRepository,
    PortalWeddingService,
    PortalWeddingRepository,
  ],
  // The staff dashboard counts new leads (D-233); a wedding asks a client's people to represent it (D-309); old leads are
  // proposed to be deleted (D-395).
  exports: [LeadCounts, ClientSignIns, LeadsRetention],
})
export class CrmModule {}

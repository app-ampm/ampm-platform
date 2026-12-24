import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ServiceAgreementsModule } from "../crm/service-agreements/service-agreements.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { CommentsModule } from "../comments/comments.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { HotelsModule } from "../hotels/hotels.module.js";
import { MediaModule } from "../media/media.module.js";
import { WeddingAboutModule } from "../projects/wedding-about.module.js";
import { AcceptedProposalsRepository } from "./accepted-proposals.repository.js";
import { EnquiriesClientController } from "./enquiries-client.controller.js";
import { EnquiryCreator } from "./enquiry-creator.js";
import { EnquiryRaise } from "./enquiry-raise.service.js";
import { EnquiryReportRepository } from "./enquiry-report.repository.js";
import { EnquiryReports } from "./enquiry-report.service.js";
import { EnquiryStaffCreate } from "./enquiry-staff-create.service.js";
import { EnquiryWedding } from "./enquiry-wedding.service.js";
import { EnquiryWithdrawal } from "./enquiry-withdrawal.js";
import { EnquiriesClientService } from "./enquiries-client.service.js";
import { EnquiriesController } from "./enquiries.controller.js";
import { EnquiriesRepository } from "./enquiries.repository.js";
import { EnquiriesService } from "./enquiries.service.js";
import { EnquiryAssignmentService } from "./enquiry-assignment.js";
import { EnquiryEventsRepository } from "./enquiry-events.repository.js";
import { EnquiryInsightsRepository } from "./enquiry-insights.repository.js";
import { EnquiryShareAdvance } from "./enquiry-share-advance.js";
import { ProposalApprovalSubject } from "./proposal-approval-subject.js";
import { ProposalApprovalsRepository } from "./proposal-approvals.repository.js";
import { ProposalApprovals } from "./proposal-approvals.service.js";
import { ProposalDecisions } from "./proposal-decisions.service.js";
import { ProposalHistory } from "./proposal-history.js";
import { EnquiryLinks } from "./enquiry-links.service.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import { EnquiryTimeline } from "./enquiry-timeline.service.js";
import { EnquiryTransitionWriter } from "./enquiry-transition-writer.js";
import { EnquiryPipelineService } from "./enquiry-pipeline.js";
import { SiteVisitsClientController } from "./site-visits-client.controller.js";
import { SiteVisitsClientService } from "./site-visits-client.service.js";
import { SiteVisitsController } from "./site-visits.controller.js";
import { SiteVisitsRepository } from "./site-visits.repository.js";
import { SiteVisitsService } from "./site-visits.service.js";
import { ProposalCommentsService } from "./proposal-comments.service.js";
import { ProposalDocumentService } from "./proposal-document.service.js";
import { ProposalThreadClientController } from "./proposal-thread-client.controller.js";
import { ProposalThreadController } from "./proposal-thread.controller.js";
import { ProposalsClientController } from "./proposals-client.controller.js";
import { ProposalsClientService } from "./proposals-client.service.js";
import { ProposalsController } from "./proposals.controller.js";
import { ProposalsRepository } from "./proposals.repository.js";
import { ProposalsService } from "./proposals.service.js";
import { BookingContractsRepository } from "./booking-contracts.repository.js";
import { BookingContracts } from "./booking-contracts.service.js";
import { BookingMilestonesClientController } from "./booking-milestones-client.controller.js";
import { BookingMilestonesClientService } from "./booking-milestones-client.service.js";
import { BookingMilestonesController } from "./booking-milestones.controller.js";
import { BookingMilestonesRepository } from "./booking-milestones.repository.js";
import { BookingMilestonesService } from "./booking-milestones.service.js";
import { BookingNotices } from "./booking-notices.js";
import { ClientRemindersService } from "./client-reminders.service.js";
import { MilestoneContractService } from "./milestone-contract.service.js";
import { MilestoneOverdueService } from "./milestones.overdue.service.js";
import { AssistanceRequestsController } from "./assistance-requests.controller.js";
import { AssistanceRequestsService } from "./assistance-requests.service.js";
import { EnquiryDraftsRepository } from "./enquiry-drafts.repository.js";
import { EnquiryCounts } from "./enquiry-counts.js";
import { VisitDays } from "./visit-days.service.js";

/**
 * Module D — Hotel consultancy. 10.1 built the enquiry pipeline (`consultancy-admin` on
 * `consultancy.enquiries.*`; the client side `consultancy` gated on `hotel_assistance`); 10.3 added site
 * visits (`consultancy.site_visits.*`); 10.4 adds hotel proposals (`consultancy.proposals.*`, the
 * client/internal money split with `read_internal_amount`, the version/decision machine, sharing advances
 * the enquiry to `client_decision`, and handler-less `consultancy.proposal.*` events); 10.5 adds booking
 * milestones (`consultancy.booking_milestones.*`), the AC-05.6 confirmed-guard on the enquiry transition
 * and an hourly overdue sweep; D-265 tells the client of their visits and steps and reminds them; D-132 attaches the signed contract to a `contract_signed` milestone
 * through Module N's DocumentsService (a downward D→N dependency). It reads Module C
 * through HotelsService, reaches Module B through ServiceAgreementsService (the AC-05.7 gate) and domain
 * events; account resolution reads the CRM `account_contacts` table directly (the recorded D-063 shortcut).
 * A wedding's family approves its proposals through Module I's approvals, which this one registers with
 * and asks (D-317), its hotel's picture beside each through Module N's MediaService (D-318).
 * A new enquiry joins the wedding it is for, which the projects module's leaf says (WeddingAboutModule, D-347).
 * Who may hold an enquiry comes from the policy kernel (PolicyModule's PrincipalService.staffHolding).
 * PrismaService, the EventBus, ConfigService and the policy/audit kernel are @Global.
 */
@Module({
  imports: [
    ApprovalsModule,
    CommentsModule,
    HotelsModule,
    MediaModule,
    NotificationModule,
    ServiceAgreementsModule,
    DocumentsModule,
    PolicyModule,
    WeddingAboutModule,
  ],
  controllers: [
    AssistanceRequestsController,
    EnquiriesController,
    EnquiriesClientController,
    SiteVisitsController,
    SiteVisitsClientController,
    ProposalsController,
    ProposalsClientController,
    ProposalThreadController,
    ProposalThreadClientController,
    BookingMilestonesController,
    BookingMilestonesClientController,
  ],
  providers: [
    AssistanceRequestsService,
    EnquiryDraftsRepository,
    EnquiriesService,
    EnquiriesClientService,
    EnquiryCreator,
    EnquiryRaise,
    EnquiryStaffCreate,
    EnquiryWedding,
    EnquiryWithdrawal,
    EnquiriesRepository,
    EnquiryAssignmentService,
    EnquiryEventsRepository,
    EnquiryInsightsRepository,
    EnquiryTransitionWriter,
    EnquiryTimeline,
    EnquiryNotices,
    EnquiryShareAdvance,
    ProposalHistory,
    EnquiryPipelineService,
    SiteVisitsService,
    SiteVisitsClientService,
    SiteVisitsRepository,
    VisitDays,
    ProposalsService,
    ProposalDecisions,
    ProposalApprovals,
    ProposalApprovalsRepository,
    ProposalApprovalSubject,
    ProposalsClientService,
    ProposalCommentsService,
    ProposalDocumentService,
    ProposalsRepository,
    BookingMilestonesService,
    BookingMilestonesClientService,
    BookingMilestonesRepository,
    MilestoneContractService,
    MilestoneOverdueService,
    BookingNotices,
    ClientRemindersService,
    EnquiryCounts,
    EnquiryLinks,
    AcceptedProposalsRepository,
    BookingContracts,
    BookingContractsRepository,
    EnquiryReportRepository,
    EnquiryReports,
  ],
  // Live chat raises an enquiry for a client through it (W4 slice 4e, D-225); the staff dashboard
  // counts the enquiries waiting on AMPM (D-233); a new wedding takes the client's enquiries with it (D-304);
  // a wedding's budget is filled from the proposals its family accepted (D-323), and its contract with a hotel
  // makes the enquiry's step done (D-324). The team's calendar shows the visits to hotels (D-341), and a
  // report says what became of each enquiry (D-342).
  exports: [
    EnquiryRaise,
    EnquiryCounts,
    EnquiryLinks,
    AcceptedProposalsRepository,
    BookingContracts,
    VisitDays,
    EnquiryReports,
  ],
})
export class ConsultancyModule {}

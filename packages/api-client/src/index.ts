/*
 * @ampm/api-client: the typed client and the TanStack Query hooks the apps use (api.md). Apps never
 * hand-write fetch calls.
 */

export { createApiClient, isUnwordedFailure, retryAfterSecondsOf } from "./client";
export type { ApiClient, ApiClientOptions, DeviceIdStore, RequestOptions } from "./client";
export { useIsOnline } from "./connection"; // whether AMPM can be reached
export { isUnanswered } from "./unanswered";
export { watchAppInFront } from "./app-in-front"; // D-464, with the next line
export { useMissingReads, useReadPagesAgain } from "./missing-reads";
export type { OnOutdated, UnreadableAnswer } from "./read-answer"; // D-462
export { createErrorReporter, watchUncaughtErrors } from "./error-reporter"; // D-254
export type { ErrorReporter, ErrorReporterOptions } from "./error-reporter";
export { ApiProvider, createQueryClient, useApiClient } from "./provider";
export type { ApiProviderProps, QueryClientOptions } from "./provider";
export * from "./kept"; // what a phone keeps and does without a signal (D-412, D-413)
export { useMediaUrl } from "./hooks/use-media-url";
export type { TakenPicture } from "./picture-bytes"; // a photo that was just taken or picked
export { ME_QUERY_KEY, meQueryOptions, useMe, type UseMeOptions } from "./hooks/use-me";
export * from "./hooks/use-legal-consent"; // the privacy and terms consent gate (D-231)
export * from "./hooks/use-legal-documents"; // the legal texts the Super Admin publishes (D-242)
export * from "./hooks/use-staff-dashboard"; // the staff dashboard's counts (TW-01, D-233)
export { isFeatureOn } from "./features"; // a switched part of AMPM (D-306)
export { hasOwnWedding, hasSampleWedding } from "./own-wedding";
export {
  staffAccessFor,
  staffPolicyPrincipal,
  staffRoleNames,
  useStaffAccess,
  type StaffAccess,
  type StaffAccessSource,
} from "./staff-access";
export * from "./hooks/public-forms"; // the website's enquiry, demo and access-help forms
export { LEADS_QUERY_KEY, useLeads } from "./hooks/use-leads";
export * from "./hooks/accounts"; // client accounts, their contacts, and who may sign in
export {
  SUBSCRIPTIONS_QUERY_KEY,
  useAccountSubscriptions,
  useRecordPayment,
} from "./hooks/use-subscriptions";
export * from "./hooks/use-subscription-detail"; // one subscription, its history, its moves
export * from "./hooks/finance";
export {
  SUBSCRIPTION_REPORT_QUERY_KEY,
  useSubscriptionReport,
  useSubscriptionReportExport,
  type SubscriptionReportFilter,
} from "./hooks/use-subscription-report";
export * from "./hooks/leads"; // the lead, its timeline, actions, convert, demo and the funnel
export * from "./hooks/use-reports"; // the reports over the weddings (TW-83, D-342)
export * from "./hooks/use-books"; // AMPM's books for its accountant (D-343)
export { useDemoContact } from "./hooks/use-demo-contact"; // Talk to AMPM from the demo (DM-01)
// Module A admin console (feature 5.1): the staff directory (TW-90). Staff-only; gated server-side.
export {
  STAFF_USERS_QUERY_KEY,
  staffUserQueryKey,
  useStaffUser,
  useStaffUsers,
} from "./hooks/use-staff-users";
export {
  useInviteStaffUser,
  useReinviteStaffUser,
  useResetStaffAuthenticator,
  useSetStaffUserStatus,
  useUpdateStaffUser,
} from "./hooks/use-staff-user-mutations";
export {
  ASSIGNABLE_ROLES_QUERY_KEY,
  CAPABILITIES_QUERY_KEY,
  ROLES_QUERY_KEY,
  useAssignableRoles,
  useAssignStaffRole,
  useCapabilities,
  useCreateRole,
  useDeleteRole,
  useRoles,
  useUnassignStaffRole,
  useUpdateRole,
} from "./hooks/use-staff-roles";
export * from "./hooks/admin-records"; // the audit log, its export and the documents list
export { NOTIFICATIONS_QUERY_KEY, useNotifications } from "./hooks/use-notifications";
export * from "./hooks/use-own-notifications";
export * from "./hooks/use-notification-preferences";
export * from "./hooks/use-push-device";
export { CHAT_QUERY_KEY } from "./hooks/chat-keys";
export * from "./hooks/use-chat-console"; // the staff console (D-223): its settings and the client panel
export * from "./hooks/use-chat-live"; // the shared socket's live updates and typing (D-221)
export * from "./hooks/use-chat"; // live chat (Q20, D-220): conversations, messages, read receipts
export * from "./hooks/use-notification-templates";
export {
  CONFIGURATIONS_QUERY_KEY,
  useConfigurations,
  useUpdateConfiguration,
  type UpdateConfigurationInput,
} from "./hooks/use-configurations";
export {
  useCursorList,
  type CursorListOptions,
  type CursorListResult,
  type CursorPage,
} from "./hooks/use-cursor-list";
export * from "./hooks/use-developer"; // what is live, and the providers' keys (D-436, D-437)
export * from "./hooks/use-plan-admin"; // plan administration (TW-92)
export * from "./hooks/use-plans"; // and the public catalogue
export { usePortalBankTransfer } from "./hooks/use-portal-bank-transfer";
export { usePortalSubscribe } from "./hooks/use-portal-subscribe";
export { useCompletePayment } from "./hooks/use-complete-payment";
export { useVerifyPayment } from "./hooks/use-verify-payment";
export * from "./hooks/use-portal-plan"; // own plan, receipts (D-217)
export * from "./hooks/use-portal-wedding"; // the "Your wedding" step before it (D-218)
export { HOTELS_QUERY_KEY, useHotels } from "./hooks/use-hotels";
export { hotelQueryKey, useHotel } from "./hooks/use-hotel";
export { SAVED_HOTELS_QUERY_KEY, useSavedHotels } from "./hooks/use-saved-hotels";
// Staff read of clients' saved hotels (`hotels.saved_hotels.read`): the client hub and the wishlists list.
export {
  CLIENT_SAVED_HOTELS_QUERY_KEY,
  clientSavedHotelsPath,
  useClientSavedHotels,
  type ClientSavedHotelsQuery,
} from "./hooks/use-client-saved-hotels";
export { SAVED_HOTEL_IDS_QUERY_KEY, useSavedHotelIds } from "./hooks/use-saved-hotel-ids";
export { useSaveHotel } from "./hooks/use-save-hotel";
export { useSaveHotels } from "./hooks/use-save-hotels";
export { useCompare } from "./hooks/use-compare";
export { DESTINATIONS_QUERY_KEY, useDestination, useDestinations } from "./hooks/use-destinations";
export { useUnsaveHotel } from "./hooks/use-unsave-hotel";
export { useUpdateSavedNote } from "./hooks/use-update-saved-note";
// H1.1 staff hotel catalogue + photo management (Module C + Module N media). Staff-only; gated server-side.
export {
  STAFF_DESTINATIONS_QUERY_KEY,
  STAFF_HOTELS_QUERY_KEY,
  staffHotelQueryKey,
  useCreateDestination,
  useCreateHotel,
  useStaffDestinations,
  useStaffHotel,
  useStaffHotels,
  useUpdateDestination,
  useUpdateHotel,
} from "./hooks/use-staff-hotels";
export * from "./hooks/use-hotel-demo-set"; // the demo set and its limits (TW-21, D-207)
// Hotel information requests, the staff side (D-188 §3 and §7): listed in their own barrel.
export * from "./hotel-info-requests";
// The hotel form's public routes, the website's side (D-189 §4, §5): listed in their own barrel.
export * from "./hotel-form";
export * from "./hooks/use-rsvp"; // a wedding guest's own page (D-364)
export {
  hotelImportApplyPath,
  hotelImportPreviewPath,
  useHotelImportApply,
  useHotelImportPreview,
  type HotelImportApplyInput,
  type HotelImportPreviewInput,
} from "./hooks/use-hotel-import";
export {
  HOTEL_CUISINE_OPTIONS_QUERY_KEY,
  useHotelCuisineOptions,
} from "./hooks/use-hotel-cuisine-options";
export {
  useCreateContact,
  useCreateRoom,
  useCreateVenue,
  useDeleteContact,
  useDeleteRoom,
  useDeleteVenue,
  useUpdateContact,
  useUpdateRoom,
  useUpdateVenue,
} from "./hooks/use-hotel-subresources";
export {
  useRetireHotelRow,
  useSetPhotoSubject,
  type PhotoSubjectInput,
  type RetireHotelRowInput,
} from "./hooks/use-hotel-rows";
export {
  rateCardsQueryKey,
  useAddRateItem,
  useCreateRateCard,
  useDeleteRateCard,
  useDeleteRateItem,
  useHotelRateCards,
  useHotelVerifications,
  useRecordVerification,
  useUpdateRateCard,
  useUpdateRateItem,
  useVerifyRateCard,
  verificationsQueryKey,
} from "./hooks/use-hotel-rates";
// The verification queue across hotels and the bulk record (TW-24, D-235).
export * from "./hooks/use-verification-queue";
export * from "./hooks/use-rate-card-season";
export * from "./hooks/use-client-preview";
export {
  useAttachReferenceConsent,
  useCreateHotelReference,
  useDeleteHotelReference,
  useHotelReferences,
  useReferenceConsentLink,
  useUpdateHotelReference,
  weddingReferencesQueryKey,
} from "./hooks/use-hotel-references";
export {
  hotelDocumentsQueryKey,
  hotelDocumentUploadPath,
  useDeleteHotelDocument,
  useHotelDocumentLink,
  useHotelDocuments,
  useUploadHotelDocument,
  type HotelDocumentUploadInput,
} from "./hooks/use-hotel-documents";
export {
  hotelMediaQueryKey,
  useAddHotelMedia,
  useDeleteMedia,
  useHotelMedia,
  useMediaDownloadUrl,
  useUpdateMedia,
  type AddHotelMediaInput,
} from "./hooks/use-hotel-media";
export type { AddMediaInput } from "./hooks/add-media";
// Module D consultancy (feature 10.1): the client side of hotel enquiries (CP-07/08).
export {
  HOTEL_ENQUIRIES_QUERY_KEY,
  hotelEnquiryQueryKey,
  useHotelEnquiries,
  useHotelEnquiry,
  type HotelEnquiriesQuery,
} from "./hooks/use-hotel-enquiries";
export { useRequestHotelAssistance } from "./hooks/use-request-hotel-assistance";
export {
  useAssistanceServices,
  useDiscardEnquiryDraft,
  useSendAssistanceRequest,
} from "./hooks/use-assistance-requests";
export { useUpdateEnquiryNote } from "./hooks/use-update-enquiry-note";
export { useWithdrawEnquiry } from "./hooks/use-withdraw-enquiry";
export {
  SERVICE_AGREEMENTS_QUERY_KEY,
  serviceAgreementQueryKey,
  useServiceAgreement,
  useServiceAgreements,
} from "./hooks/use-service-agreements";
export { useAcceptServiceAgreement } from "./hooks/use-accept-service-agreement";
export { siteVisitsQueryKey, useSiteVisits } from "./hooks/use-site-visits";
export { useUpdateSiteVisitFeedback } from "./hooks/use-update-site-visit-feedback";
export {
  hotelProposalQueryKey,
  hotelProposalsQueryKey,
  useHotelProposal,
  useHotelProposals,
} from "./hooks/use-hotel-proposals";
export { useDecideHotelProposal } from "./hooks/use-decide-hotel-proposal";
export * from "./hooks/use-proposal-thread"; // a proposal's comment thread and document (D-228)
export {
  bookingMilestoneQueryKey,
  bookingMilestonesQueryKey,
  useBookingMilestone,
  useBookingMilestones,
} from "./hooks/use-booking-milestones";
// Module D consultancy (feature 10.x, Slice 2): the STAFF side of the pipeline (consultancy-admin + crm),
// read as the internal view and driven by status transitions. Staff-only — gated server-side by role.
export {
  STAFF_ENQUIRIES_QUERY_KEY,
  staffEnquiriesPath,
  useCreateStaffEnquiry,
  staffEnquiryQueryKey,
  useStaffEnquiries,
  useStaffEnquiry,
  useStaffEnquiryPipeline,
  useTransitionEnquiry,
  type StaffEnquiriesQuery,
} from "./hooks/use-staff-enquiries";
// TW-27: a hotel's reply, a negotiation note or an update for the client, onto the timeline (D-261).
export { useAddEnquiryEvent } from "./hooks/use-add-enquiry-event";
// Who holds an enquiry: the owner picker's team list and the internal-fields edit that assigns it.
export {
  ENQUIRY_ASSIGNEES_QUERY_KEY,
  useEnquiryAssignees,
  useUpdateStaffEnquiry,
} from "./hooks/use-enquiry-assignment";
export {
  STAFF_PROPOSALS_QUERY_KEY,
  staffProposalsQueryKey,
  useCreateProposal,
  useReviseProposal,
  useShareProposal,
  useStaffProposals,
  useUpdateProposal,
} from "./hooks/use-staff-proposals";
export * from "./hooks/use-staff-site-visits";
export {
  STAFF_MILESTONES_QUERY_KEY,
  staffMilestonesQueryKey,
  useCreateBookingMilestone,
  useAttachMilestoneContract,
  useMilestoneContractLink,
  useStaffBookingMilestones,
  useTransitionBookingMilestone,
  useUpdateBookingMilestone,
} from "./hooks/use-staff-booking-milestones";
export {
  AGREEMENT_WAITING_REFRESH_MS,
  STAFF_SERVICE_AGREEMENTS_QUERY_KEY,
  useAgreementSignedCopyLink,
  useCreateServiceAgreement,
  useMarkAgreementSignedOffline,
  useStaffServiceAgreements,
  useTransitionServiceAgreement,
  useUpdateServiceAgreement,
  type StaffServiceAgreementsQuery,
} from "./hooks/use-staff-service-agreements";
export { SERVICE_TYPES_QUERY_KEY, useServiceTypes } from "./hooks/use-service-types";
export * from "./hooks/wedding-workspace"; // everything of phase 2
export * from "./hooks/sign-in";

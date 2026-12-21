/*
 * Hotel information requests, the staff side (D-188 §3 and §7): the inbox (TW-99), a hotel's request
 * panel, and the Send request and Invite a new hotel sheets. Staff-only; gated server-side. Re-exported
 * whole by the package index, which is at its length limit.
 */

export {
  HOTEL_FORM_MODE_QUERY_KEY,
  HOTEL_INFO_REQUESTS_QUERY_KEY,
  hotelDuplicateHintsPath,
  hotelInfoRequestHistoryQueryKey,
  hotelInfoRequestQueryKey,
  hotelInfoRequestsPath,
  hotelInfoRequestSubmissionQueryKey,
  useHotelDuplicateHints,
  useHotelFormMode,
  useHotelInfoRequest,
  useHotelInfoRequestHistory,
  useHotelInfoRequests,
  useHotelInfoRequestSubmission,
  useHotelInfoRequestsToReview,
  type HotelDuplicateHintsFound,
  type HotelInfoRequestsQuery,
  type HotelInfoRequestsToReview,
} from "./hooks/use-hotel-info-requests";
export { useHotelInfoRequestFileLink } from "./hooks/use-hotel-info-request-files";
export {
  useMarkHotelInfoRequestCorrection,
  type HotelInfoRequestCorrectionChange,
} from "./hooks/use-hotel-info-request-corrections";
export {
  useClaimHotelInfoRequest,
  useCreateHotelInfoRequest,
  useRecordHotelInfoRequestShare,
  useReissueHotelInfoRequest,
  useRejectHotelInfoRequest,
  useReleaseHotelInfoRequest,
  useRemoveHotelInfoRequestContributor,
  useReopenHotelInfoRequest,
  useRequestHotelInfoRequestChanges,
  useRevokeHotelInfoRequest,
  useUpdateHotelInfoRequest,
  type HotelInfoRequestChange,
} from "./hooks/use-hotel-info-request-actions";
export {
  hotelMergePreviewQueryKey,
  useConfirmHotelContactChannel,
  useHotelMergePreview,
  useMergeHotelInfoRequest,
  useSaveHotelReviewDraft,
} from "./hooks/use-hotel-info-request-merge";
export {
  useBulkRefreshHotelInfoRequests,
  useRemindHotelInfoRequest,
} from "./hooks/use-hotel-info-request-refresh";
export {
  HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY,
  useCorrectHotelIntakeContributor,
  useExportHotelIntakeContributor,
  useHotelIntakeContributors,
  useMaskHotelIntakeContributor,
} from "./hooks/use-hotel-intake-contributors";
export {
  HOTEL_INTAKE_RETENTION_QUERY_KEY,
  useApproveHotelIntakeRetention,
  useHotelIntakeRetentionCandidates,
} from "./hooks/use-hotel-intake-retention";

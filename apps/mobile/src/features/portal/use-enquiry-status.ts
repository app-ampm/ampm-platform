import type { HotelEnquiryClientView } from "@ampm/core";

import { useIsReadOnly } from "../consultancy/use-is-read-only";
import { isAnswerDue } from "./next-step";
import { PROPOSAL_TO_READ, savedStatus, type SavedStatus } from "./saved-status.format";

export interface EnquiryStatus {
  /** Where it stands, as `savedStatus` says it, without asking for an answer they cannot give. */
  readonly statusOf: (enquiry: HotelEnquiryClientView | undefined, now: Date) => SavedStatus;
  /** Whether it needs their answer and can have it, which is what gold asks for. */
  readonly isDue: (enquiry: HotelEnquiryClientView, now: Date) => boolean;
}

/**
 * Where the client's enquiries stand, their plan's standing with them: once it has ended, a proposal that
 * waited for their answer is there to read, and none is asked for.
 *
 *   const { statusOf, isDue } = useEnquiryStatus();
 *   statusOf(enquiry, new Date()).line // "They have your dates. Their proposal is here to read."
 */
export function useEnquiryStatus(): EnquiryStatus {
  const isReadOnly = useIsReadOnly();
  return {
    statusOf: (enquiry, now) =>
      isReadOnly && enquiry && isAnswerDue(enquiry, now)
        ? PROPOSAL_TO_READ
        : savedStatus(enquiry, now),
    isDue: (enquiry, now) => !isReadOnly && isAnswerDue(enquiry, now),
  };
}

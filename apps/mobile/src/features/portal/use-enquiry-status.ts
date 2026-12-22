import type { HotelEnquiryClientView } from "@ampm/core";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";

import { isSettled } from "../consultancy/enquiry.format";
import { isAnswerDue } from "./next-step";
import { savedStatus, type SavedStatus } from "./saved-status.format";

export interface EnquiryStatus {
  /** Where it stands, as `savedStatus` says it, or that its wedding is on hold. */
  readonly statusOf: (enquiry: HotelEnquiryClientView | undefined, now: Date) => SavedStatus;
  /** Whether it needs their answer and can have it, which is what gold asks for. */
  readonly isDue: (enquiry: HotelEnquiryClientView, now: Date) => boolean;
}

/**
 * Where the client's enquiries stand, their weddings' standing with them (D-307): one on a wedding on hold
 * says that, and asks for no answer until AMPM starts again. A settled one stays settled.
 *
 *   const { statusOf, isDue } = useEnquiryStatus();
 *   statusOf(enquiry, new Date()).line // "Your wedding is on hold."
 */
export function useEnquiryStatus(): EnquiryStatus {
  const stopOf = useWeddingStops();
  return {
    statusOf: (enquiry, now) => {
      const stop = enquiry && !isSettled(enquiry) ? stopOf(enquiry.projectId) : null;
      if (!stop) return savedStatus(enquiry, now);
      return { chip: { label: stop.chip, tone: "neutral" }, line: `${stop.title}.` };
    },
    isDue: (enquiry, now) => isAnswerDue(enquiry, now) && stopOf(enquiry.projectId) === null,
  };
}

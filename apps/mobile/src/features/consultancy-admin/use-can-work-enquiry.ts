import { useStaffAccess } from "@ampm/api-client";
import type { HotelEnquiryStaffView } from "@ampm/core";

const ENQUIRY_UPDATE = "consultancy.enquiries.update";

/**
 * Whether the reader may write on an enquiry: their role works enquiries and this one is still open (a
 * closed one's history is done). The server refuses both; this only leaves the buttons out.
 */
export function useCanWorkEnquiry({ status }: Pick<HotelEnquiryStaffView, "status">): boolean {
  return useStaffAccess().holds(ENQUIRY_UPDATE) && status !== "closed";
}

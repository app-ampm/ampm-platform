import { useStaffAccess } from "@ampm/api-client";
import type { HotelEnquiryStaffView, HotelEnquiryStatus } from "@ampm/core";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import { enquiryMoves } from "./enquiry-moves";

const ENQUIRY_UPDATE = "consultancy.enquiries.update";

/**
 * Whether the reader may write on an enquiry: their role works enquiries and this one is still open (a
 * closed one's history is done). The server refuses both; this only leaves the buttons out.
 */
export function useCanWorkEnquiry({ status }: Pick<HotelEnquiryStaffView, "status">): boolean {
  return useStaffAccess().holds(ENQUIRY_UPDATE) && status !== "closed";
}

/**
 * Where the reader may move an enquiry, the next step first: nothing for a role that only reads enquiries.
 *
 *   const moves = useEnquiryMoves(enquiry);
 */
export function useEnquiryMoves(
  enquiry: Pick<HotelEnquiryStaffView, "status" | "projectId">,
): readonly HotelEnquiryStatus[] {
  const principalOn = useWeddingPrincipal();
  const canWork = useCanWorkEnquiry(enquiry);
  const { projectId } = enquiry;
  return canWork ? enquiryMoves(principalOn(projectId ? { id: projectId } : null), enquiry) : [];
}

import type { HotelEnquiryStaffView, HotelEnquiryStatus } from "@ampm/core";
import { canTransition, type PolicyPrincipal } from "@ampm/policy";

/**
 * Where an enquiry can go from each status (permission-matrix §7), the pipeline's next step first. `closed`
 * comes last, because it asks how the enquiry ended.
 */
const NEXT: Record<HotelEnquiryStatus, readonly HotelEnquiryStatus[]> = {
  draft: ["submitted", "closed"],
  submitted: ["awaiting_hotel", "proposal_received", "closed"],
  awaiting_hotel: ["response_received", "proposal_received", "closed"],
  response_received: ["negotiating", "visit_scheduled", "proposal_received", "closed"],
  negotiating: ["visit_scheduled", "proposal_received", "closed"],
  visit_scheduled: ["proposal_received", "closed"],
  proposal_received: ["client_decision", "closed"],
  client_decision: ["confirmed", "proposal_received", "closed"],
  confirmed: ["closed"],
  closed: [],
};

/**
 * The moves open to this person on this enquiry, decided as the server decides them: the Hotel team's, some
 * of them a Project Manager's too on their own wedding. What the server also asks for (a contract before
 * confirming) it says when it is pressed.
 *
 * @example
 * enquiryMoves(principal, enquiry); // ["awaiting_hotel", "proposal_received", "closed"] for the Hotel team
 */
export function enquiryMoves(
  principal: PolicyPrincipal | null,
  { status, projectId }: Pick<HotelEnquiryStaffView, "status" | "projectId">,
): readonly HotelEnquiryStatus[] {
  if (!principal) return [];
  const on = projectId ? { projectId } : {};
  return NEXT[status].filter((to) => canTransition(principal, "hotel_enquiry", status, to, on));
}

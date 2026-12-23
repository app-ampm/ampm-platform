import { can } from "@ampm/policy";

import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";

/** RESTRICTED-FINANCE as a whole: what vendors ask AMPM (permission-matrix §5.7). */
export const VENDOR_QUOTES = "budget.vendor_quotes";
/** What AMPM offers a family, with the price they pay (§5.8). */
export const VENDOR_PROPOSALS = "vendors.vendor_proposals_client_amounts";
/** RESTRICTED-FINANCE: what the same costs AMPM (§5.8). */
const PROPOSAL_COSTS = "vendors.vendor_proposals_internal_cost";

/**
 * Whether this person may know, or set, what a wedding's proposals cost AMPM. The creative lead reads the proposals
 * without it, and a Project Manager reads it and never sets it.
 *
 * @example
 * const model = reachesCosts(principal, "read", projectId) ? toProposalWithCost : toProposal;
 */
export const reachesCosts = (
  principal: Principal,
  action: "read" | "update",
  projectId: string,
): boolean => can(toPolicyPrincipal(principal), `${PROPOSAL_COSTS}.${action}`, { projectId });

import { useMe } from "@ampm/api-client";

/**
 * Whether the client's enquiries and proposals are theirs to read but not to change: their plan ended, or
 * AMPM paused or cancelled it (permission-matrix §3). The server refuses every change then, so a page
 * leaves out what would ask for one. False until `/me` says so: the server still decides.
 *
 *   const isReadOnly = useIsReadOnly();
 *   <ProposalPaper proposal={proposal} isReadOnly={isReadOnly} />
 */
export function useIsReadOnly(): boolean {
  return useMe().data?.entitlements.readOnlyModules.includes("hotel_assistance") ?? false;
}

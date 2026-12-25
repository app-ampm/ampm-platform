import type { ApprovalListInput } from "@ampm/core";

/** Which approvals to list; the pages are the list's own. */
export type ApprovalsQuery = Omit<ApprovalListInput, "cursor" | "limit">;

/**
 * The query string of a list of approvals, naming only what was asked for.
 *
 * @example
 * approvalsSearch({ state: "waiting", projectId }); // "?state=waiting&projectId=…"
 */
export function approvalsSearch(query: ApprovalsQuery, cursor?: string): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, cursor }))
    if (value) params.set(key, value);
  const search = params.toString();
  return search ? `?${search}` : "";
}

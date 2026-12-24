import type { ClientApproval } from "@ampm/core";
import type { PageLink } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { approvalHref } from "./approvals.format";

/**
 * The way to the page an approval is looked at and answered on; nothing to press for a kind of record that
 * has no page yet.
 *
 *   const linkTo = useApprovalLink();
 *   <Card {...linkTo(approval)}>…</Card>
 */
export function useApprovalLink(): (approval: ClientApproval) => PageLink | undefined {
  const link = usePageLink();
  return (approval) => {
    const href = approvalHref(approval);
    return href === null ? undefined : link(href);
  };
}

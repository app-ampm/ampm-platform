import type { PortalPlan } from "@ampm/core";
import { Callout, type PageLink } from "@ampm/ui";

import { planNotice } from "./plan-status.format";

export interface PlanNoticeProps {
  readonly plan: PortalPlan;
  /** Where Renew goes; left out where the plans are already on the page. */
  readonly renew?: PageLink | undefined;
}

/**
 * The plan's banner (CP-01, CP-11 "States", D-217): ending soon or ended with Renew, renewed, paused
 * or cancelled. Nothing for a plan that simply runs.
 */
export function PlanNotice({ plan, renew }: PlanNoticeProps) {
  const notice = planNotice(plan);
  if (!notice) return null;
  const action = plan.renewable && renew ? { label: "Renew your plan", ...renew } : undefined;
  return (
    <Callout kind={notice.kind} title={notice.title} action={action} testID="plan-notice">
      {notice.body}
    </Callout>
  );
}

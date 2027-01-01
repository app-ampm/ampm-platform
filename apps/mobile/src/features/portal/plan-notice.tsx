import type { PortalPlan } from "@ampm/core";
import { Callout } from "@ampm/ui";

import { planNotice } from "./plan-status.format";

export interface PlanNoticeProps {
  readonly plan: PortalPlan;
}

/**
 * The plan's banner (CP-01, CP-11 "States", D-217): renewed, paused or cancelled. Nothing for a plan that simply runs.
 */
export function PlanNotice({ plan }: PlanNoticeProps) {
  const notice = planNotice(plan);
  if (!notice) return null;
  return (
    <Callout kind={notice.kind} title={notice.title} testID="plan-notice">
      {notice.body}
    </Callout>
  );
}

import type { PortalPlan } from "@ampm/core";
import { Callout } from "@ampm/ui";

import { planNotice } from "./plan-status.format";

export interface PlanNoticeProps {
  readonly plan: PortalPlan;
  /** Where Renew goes; left out where the plans are already on the page. */
  readonly onRenew?: (() => void) | undefined;
  readonly blur?: boolean | undefined;
}

/**
 * The plan's banner (CP-01, CP-11 "States", D-217): ending soon or ended with Renew, renewed, paused
 * or cancelled. Nothing for a plan that simply runs.
 */
export function PlanNotice({ plan, onRenew, blur }: PlanNoticeProps) {
  const notice = planNotice(plan);
  if (!notice) return null;
  const action =
    plan.renewable && onRenew ? { label: "Renew your plan", onPress: onRenew } : undefined;
  return (
    <Callout
      kind={notice.kind}
      title={notice.title}
      action={action}
      blur={blur}
      testID="plan-notice"
    >
      {notice.body}
    </Callout>
  );
}

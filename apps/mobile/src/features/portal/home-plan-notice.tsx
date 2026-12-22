import { usePortalPlan } from "@ampm/api-client";

import { usePageLink } from "@/navigation/use-page-link";

import { PlanNotice } from "./plan-notice";

/**
 * The plan's banner on the subscriber home (CP-01 "subscription card … expiring banner", D-217), with
 * Renew leading to the plan page. Quiet while the plan loads or fails: the plan card says the rest.
 */
export function HomePlanNotice() {
  const link = usePageLink();
  const plan = usePortalPlan();
  if (!plan.data) return null;
  return <PlanNotice plan={plan.data} renew={link("/portal/plan")} />;
}

import { usePortalPlan } from "@ampm/api-client";
import { Callout } from "@ampm/ui";

import { useAreaNavigation } from "@/navigation/use-area-navigation";

import { readOnlyNotice } from "../portal/plan-status.format";
import { useIsReadOnly } from "./use-is-read-only";

/**
 * Over a page that a client can read but not change: why, in the plan's own words, and the way to renew it
 * on their home, which has the plans. Nothing while they may change it, or before the plan is known.
 *
 *   <ReadOnlyNote />
 */
export function ReadOnlyNote() {
  const isReadOnly = useIsReadOnly();
  const plan = usePortalPlan({ enabled: isReadOnly });
  const { link } = useAreaNavigation();
  if (!isReadOnly || plan.isPending) return null;
  const { kind, title, body, renew } = readOnlyNotice(plan.data?.current);
  const action = renew ? { label: renew, ...link("/portal") } : undefined;
  return (
    <Callout kind={kind} title={title} action={action} testID="read-only-note">
      {body}
    </Callout>
  );
}

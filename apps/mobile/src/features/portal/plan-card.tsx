import { clientAmount, type PlanPublicView } from "@ampm/core";
import { Stack, formatMoney } from "@ampm/ui";

import { PlanAction } from "./plan-action";
import { PlanOffer } from "./plan-offer";
import { usePlanPurchase } from "./use-plan-purchase";

export interface PlanCardProps {
  readonly plan: PlanPublicView;
  /** One of several on the page: it shows its name, and its button is not the page's gold one. */
  readonly isOneOfMany: boolean;
  /** The end of the plan that runs now: a renewal starts then. */
  readonly startsAfter?: string | null | undefined;
}

/** One plan to pay for: what it opens, then the button and the terms. */
export function PlanCard({ plan, isOneOfMany, startsAfter }: PlanCardProps) {
  const purchase = usePlanPurchase(plan.id, plan.name);
  const price = formatMoney(clientAmount(plan.price.minor, plan.price.currency)).text;
  return (
    <Stack gap={4}>
      <PlanOffer
        plan={plan}
        phase={purchase.phase}
        hasName={isOneOfMany}
        startsAfter={startsAfter}
      />
      <PlanAction
        purchase={purchase}
        label={`Pay ${price}`}
        variant={isOneOfMany ? "secondary" : "primary"}
      />
    </Stack>
  );
}

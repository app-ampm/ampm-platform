import { clientAmount, type PlanPublicView } from "@ampm/core";
import { Card, Columns, Stack, Text, formatMoney } from "@ampm/ui";

import { PlanAction } from "./plan-action";
import { PlanList } from "./plan-list";
import { PlanOffer } from "./plan-offer";
import { usePlanPurchase } from "./use-plan-purchase";
import { WeddingStep } from "./wedding-step";

const RATIOS = [2.4, 1] as const;
const FIRST = "1. Is this right?";

export interface PlanCheckoutProps {
  readonly plans: readonly PlanPublicView[];
  /** The wedding's details are confirmed: the payment opens. */
  readonly canPay: boolean;
}

/** One plan at a desk: the details and the payment on paper, the offer beside them. */
function OnePlan({ plan, canPay }: { readonly plan: PlanPublicView; readonly canPay: boolean }) {
  const purchase = usePlanPurchase(plan.id, plan.name);
  const price = formatMoney(clientAmount(plan.price.minor, plan.price.currency)).text;
  return (
    <Columns ratios={RATIOS} gap={5.5} align="start" testID="activation-columns">
      <Stack gap={5.5}>
        <WeddingStep title={FIRST} />
        {canPay ? (
          <Card tone="paper" testID="plan-pay">
            <Stack gap={4}>
              <Text variant="heading">2. Pay</Text>
              <PlanAction purchase={purchase} label={`Pay ${price}`} />
            </Stack>
          </Card>
        ) : null}
      </Stack>
      <PlanOffer plan={plan} phase={purchase.phase} />
    </Columns>
  );
}

/**
 * The payment page at a desk (Portal-Activate): check the wedding's details, then pay once. With more
 * than one plan on sale each keeps its own button beside the details.
 */
export function PlanCheckout({ plans, canPay }: PlanCheckoutProps) {
  const [only] = plans;
  if (only && plans.length === 1) return <OnePlan plan={only} canPay={canPay} />;
  return (
    <Columns ratios={RATIOS} gap={5.5} align="start" testID="activation-columns">
      <WeddingStep title={FIRST} />
      {canPay ? <PlanList /> : null}
    </Columns>
  );
}

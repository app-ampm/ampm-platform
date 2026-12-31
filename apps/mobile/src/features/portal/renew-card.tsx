import { clientAmount, type PlanPublicView } from "@ampm/core";
import { formatMoney, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { PlanAction } from "./plan-action";
import { PlanList, PlansOnSale } from "./plan-list";
import { termSpan } from "./portal.format";
import { usePlanPurchase } from "./use-plan-purchase";
import { WeddingFirst } from "./wedding-step";

interface RenewWords {
  readonly title: string;
  readonly text: string;
}

interface RenewLoneProps extends RenewWords {
  readonly plan: PlanPublicView;
  readonly startsAfter?: string | null | undefined;
}

function RenewLone({ plan, title, text, startsAfter }: RenewLoneProps) {
  const purchase = usePlanPurchase(plan.id, plan.name);
  const price = formatMoney(clientAmount(plan.price.minor, plan.price.currency)).text;
  return (
    <Panel tone="ivory" title={title} testID="plan-renew">
      <Text tone="primary" className="text-md">
        {text}
      </Text>
      {plan.termDays === null ? null : (
        <Text tone="primary" className="pb-2 text-md">
          {termSpan(plan.termDays, new Date(), startsAfter)}
        </Text>
      )}
      <PlanAction purchase={purchase} label={`Renew for ${price}`} look="button" />
    </Panel>
  );
}

export interface RenewCardProps extends RenewWords {
  /** The end of the plan that runs now: the next one starts then. */
  readonly startsAfter?: string | null | undefined;
}

/**
 * Renewing, on the page's ivory card (APlan, AEnded): what it gives back, when it runs and the one button. A client whose
 * wedding was never confirmed fills that in first, as the API starts no plan before it (Q2, D-218).
 *
 *   <RenewCard title="Open it again for a month" text="You get back the hotel pages, the rates, your notes…" />
 */
export function RenewCard({ title, text, startsAfter }: RenewCardProps) {
  return (
    <WeddingFirst>
      <PlansOnSale>
        {([only, ...others]) =>
          only && others.length === 0 ? (
            <RenewLone plan={only} {...{ title, text, startsAfter }} />
          ) : (
            <PlanList startsAfter={startsAfter} />
          )
        }
      </PlansOnSale>
    </WeddingFirst>
  );
}

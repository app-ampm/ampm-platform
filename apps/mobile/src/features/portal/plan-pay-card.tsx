import { useWeddingDetails } from "@ampm/api-client";
import { clientAmount, type PlanPublicView } from "@ampm/core";
import { Card, formatMoney, MoneyText, Skeleton, StatusChip, Text } from "@ampm/ui";

import { PlanAction } from "./plan-action";
import { termSpan, termWords } from "./portal.format";
import { usePlanPurchase } from "./use-plan-purchase";

export interface PlanPayCardProps {
  readonly plan: PlanPublicView;
  /** One of several on the page: it stands on a plain panel, as only one card is ivory. */
  readonly isOneOfMany?: boolean | undefined;
  /** The end of the plan that runs now: a renewal starts then. */
  readonly startsAfter?: string | null | undefined;
}

/** What it is and for how long: "Hotel discovery, for a month". */
const nameLine = ({ name, termDays }: PlanPublicView): string =>
  termDays === null ? name : `${name}, for ${termWords(termDays)}`;

/** Paying for it, once their wedding's details are confirmed: the API starts no plan before that (Q2, D-218). */
function PayOnceConfirmed({
  plan,
  price,
}: {
  readonly plan: PlanPublicView;
  readonly price: string;
}) {
  const purchase = usePlanPurchase(plan.id, plan.name);
  const wedding = useWeddingDetails();
  if (wedding.isPending) return <Skeleton className="h-52 w-full rounded" />;
  if (wedding.data?.confirmedAt == null) {
    return (
      <Text weight="semibold" tone="primary" className="text-md" testID="plan-details-first">
        Tell us about your wedding first. Then you pay here.
      </Text>
    );
  }
  return (
    <>
      {purchase.phase === "idle" ? null : (
        <StatusChip label="Payment pending" tone="warning" className="mb-4 self-start" />
      )}
      <PlanAction purchase={purchase} label={`Pay ${price}`} />
    </>
  );
}

/** What a plan costs and paying for it (APlans): the price, the days it opens, how to pay and the one dark button. */
export function PlanPayCard({ plan, isOneOfMany = false, startsAfter }: PlanPayCardProps) {
  const price = clientAmount(plan.price.minor, plan.price.currency);
  return (
    <Card
      tone={isOneOfMany ? "night" : "ivory"}
      padding="none"
      className="p-5 md:px-9 md:py-8"
      testID={`plan-${plan.planKey}`}
    >
      <Text
        weight="bold"
        tone="primary"
        accessibilityRole="header"
        aria-level={2}
        className="text-md"
      >
        {nameLine(plan)}
      </Text>
      <MoneyText amount={price} variant="stat" className="pt-2.5 text-6xl md:text-6.5xl" />
      {plan.termDays === null ? null : (
        <Text className="pb-5 pt-1 text-sm">
          {termSpan(plan.termDays, new Date(), startsAfter)}
        </Text>
      )}
      <PayOnceConfirmed plan={plan} price={formatMoney(price).text} />
    </Card>
  );
}

import { View } from "react-native";

import { clientAmount, type PlanModuleView, type PlanPublicView } from "@ampm/core";
import { Artwork, Card, Icon, MoneyText, Row, StatusChip, Text } from "@ampm/ui";

import { billingLabel, planPromise, termSpan, termWords, type PaymentPhase } from "./portal.format";

/** What the plan includes, a line each. */
function Promises({ modules }: { readonly modules: readonly PlanModuleView[] }) {
  return (
    <View className="gap-1.5 md:gap-3">
      {modules.map(({ moduleKey }) => {
        const promise = planPromise(moduleKey);
        return (
          <Row key={moduleKey} gap={2.5} className="min-h-7">
            <Icon name="check" size="sm" tone="accent" className="md:hidden" />
            <Icon name={promise.icon} tone="primary" className="hidden md:flex" />
            <Text weight="semibold" tone="primary" className="flex-1 text-md md:text-lg">
              {promise.text}
            </Text>
          </Row>
        );
      })}
    </View>
  );
}

export interface PlanOfferProps {
  readonly plan: PlanPublicView;
  /** Once a purchase starts, the chip says the payment is pending. */
  readonly phase: PaymentPhase;
  /** Its name over the price, where several plans stand together. */
  readonly hasName?: boolean | undefined;
  /** The end of the plan that runs now: a renewal starts then. */
  readonly startsAfter?: string | null | undefined;
  readonly className?: string | undefined;
}

/**
 * What the client is about to pay for (App-Activate, Portal-Activate): the price, how long it opens the
 * hotels for and what it includes, on deep peacock; a desk adds the haveli over it.
 */
export function PlanOffer({ plan, phase, hasName, startsAfter, className }: PlanOfferProps) {
  const price = clientAmount(plan.price.minor, plan.price.currency);
  const isPending = phase !== "idle";
  return (
    <Card tone="peacock" className={className} testID={`plan-${plan.planKey}`}>
      <View className="gap-2">
        <Artwork name="haveli" className="mb-2 hidden h-48 w-full rounded-xl md:flex" />
        {hasName ? (
          <Text variant="subheading" accessibilityRole="header">
            {plan.name}
          </Text>
        ) : null}
        <Row gap={2} justify="between" wrap>
          <MoneyText amount={price} variant="stat" className="shrink md:text-5.5xl" />
          <StatusChip
            label={isPending ? "Payment pending" : billingLabel(plan.billingType)}
            tone={isPending ? "warning" : "neutral"}
            {...(isPending ? {} : { icon: null })}
          />
        </Row>
        {plan.termDays === null ? null : (
          <Text weight="bold" tone="primary" className="pb-1 md:pb-2 md:text-lg">
            {startsAfter === undefined
              ? termSpan(plan.termDays, new Date())
              : termSpan(plan.termDays, new Date(), startsAfter)}
          </Text>
        )}
        <Promises modules={plan.modules} />
        {plan.termDays === null ? null : (
          <Text tone="body" className="hidden pt-2 md:flex">
            {`You keep reading what you saved after ${plan.termDays >= 28 && plan.termDays <= 31 ? "the month" : termWords(plan.termDays)} ends.`}
          </Text>
        )}
      </View>
    </Card>
  );
}

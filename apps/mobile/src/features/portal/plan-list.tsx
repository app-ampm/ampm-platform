import type { ReactNode } from "react";
import { View } from "react-native";

import { usePlans } from "@ampm/api-client";
import type { PlanPublicView } from "@ampm/core";
import { EmptyState, QueryErrorState, Skeleton, Stack } from "@ampm/ui";

import { PlanPayCard } from "./plan-pay-card";

export interface PlansOnSaleProps {
  readonly children: (plans: readonly PlanPublicView[]) => ReactNode;
}

/** The plans on sale (`GET /crm/plans`), once they load; until then their loading, error, offline and empty states. */
export function PlansOnSale({ children }: PlansOnSaleProps) {
  const plans = usePlans();
  if (plans.isPending) {
    return (
      <View testID="portal-plans-loading" accessible accessibilityLabel="Loading plans">
        <Skeleton className="h-96 w-full rounded-md" />
      </View>
    );
  }
  if (plans.isError) {
    return <QueryErrorState error={plans.error} onRetry={() => void plans.refetch()} />;
  }
  if (plans.data.items.length === 0) return <EmptyState title="No plans available yet" />;
  return children(plans.data.items);
}

export interface PlanListProps {
  readonly startsAfter?: string | null | undefined;
}

/** Every plan on sale, each on its own card to pay for; a lone one is the page's ivory card. */
export function PlanList({ startsAfter }: PlanListProps) {
  return (
    <PlansOnSale>
      {(plans) => (
        <Stack gap={6}>
          {plans.map((plan) => (
            <PlanPayCard
              key={plan.id}
              plan={plan}
              isOneOfMany={plans.length > 1}
              startsAfter={startsAfter}
            />
          ))}
        </Stack>
      )}
    </PlansOnSale>
  );
}

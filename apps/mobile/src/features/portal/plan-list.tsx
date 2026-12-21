import type { ReactNode } from "react";
import { View } from "react-native";

import { usePlans } from "@ampm/api-client";
import type { PlanPublicView } from "@ampm/core";
import { EmptyState, QueryErrorState, Skeleton, Stack } from "@ampm/ui";

import { PlanCard } from "./plan-card";

export interface PlansOnSaleProps {
  readonly children: (plans: readonly PlanPublicView[]) => ReactNode;
}

/** The plans on sale (`GET /crm/plans`), once they load; until then their loading, error, offline and empty states. */
export function PlansOnSale({ children }: PlansOnSaleProps) {
  const plans = usePlans();
  if (plans.isPending) {
    return (
      <View testID="portal-plans-loading" accessible accessibilityLabel="Loading plans">
        <Skeleton className="h-96 w-full rounded-xl" />
      </View>
    );
  }
  if (plans.isError) {
    return <QueryErrorState error={plans.error} onRetry={() => void plans.refetch()} />;
  }
  if (plans.data.items.length === 0) return <EmptyState title="No plans available yet" />;
  return children(plans.data.items);
}

/** Every plan on sale as its own card to pay for. A lone plan's button is the page's one gold action. */
export function PlanList({ startsAfter }: { readonly startsAfter?: string | null | undefined }) {
  return (
    <PlansOnSale>
      {(plans) => (
        <Stack gap={6}>
          {plans.map((plan) => (
            <PlanCard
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

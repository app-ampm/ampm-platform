import type { ReactNode } from "react";

import { hasOwnWedding, useMe, usePortalPlan } from "@ampm/api-client";
import type { PortalPlan } from "@ampm/core";
import {
  Columns,
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { usePlanNeeded } from "@/features/hotels/use-plan-needed";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { PaymentHistory } from "./payment-history";
import { PlanAgreements } from "./plan-agreements";
import { PlanFromWedding } from "./plan-from-wedding";
import { PlanList } from "./plan-list";
import { PlanNotice } from "./plan-notice";
import { PlanTermCard } from "./plan-term-card";
import { WeddingFirst } from "./wedding-step";
import { WeddingSummary } from "./wedding-summary";

export interface PlanScreenProps {
  readonly tabBar?: ReactNode;
}

const NO_PLAN = {
  title: "You don’t have a plan yet",
  description: "With one you see every hotel and its rates, and we talk to the hotels for you.",
} as const;

/** Before the first payment: what a plan opens, and the way to it, which is here for a family's wedding home. */
function NoPlan() {
  const planNeeded = usePlanNeeded(NO_PLAN);
  const hasWeddingHome = hasOwnWedding(useMe().data);
  if (hasWeddingHome) return <PlanFromWedding />;
  return <EmptyState {...planNeeded} testID="plan-none" />;
}

/** The plan, its banner and, when Renew is offered, the plans to renew with. */
function PlanColumn({ plan }: { readonly plan: PortalPlan }) {
  return (
    <Stack gap={4}>
      {plan.current || plan.next ? <PlanTermCard plan={plan} /> : <NoPlan />}
      <PlanNotice plan={plan} />
      <PlanAgreements />
      {plan.renewable ? (
        <Stack gap={3} testID="plan-renew">
          <Text variant="heading">Renew</Text>
          <WeddingFirst>
            <PlanList startsAfter={plan.current?.endsAt} />
          </WeddingFirst>
        </Stack>
      ) : null}
    </Stack>
  );
}

function PlanBody() {
  const plan = usePortalPlan();
  const goToSignIn = useGoToSignIn();
  if (plan.isPending) return <Skeleton className="h-48 w-full rounded-xl" testID="plan-loading" />;
  if (plan.isError) {
    return (
      <QueryErrorState
        error={plan.error}
        onRetry={() => void plan.refetch()}
        onSignIn={goToSignIn}
      />
    );
  }
  return (
    <Columns ratios={[1.1, 1]} gap={5.5} align="start" testID="plan-columns">
      <PlanColumn plan={plan.data} />
      <Stack gap={4}>
        <WeddingSummary />
        <PaymentHistory />
      </Stack>
    </Columns>
  );
}

/**
 * The subscriber's plan page, `/portal/plan` (CP-11, D-217): the current term and a waiting renewal,
 * the banner, the agreements AMPM has sent (D-240), Renew with the plan cards when the term is ending or
 * has ended (after the wedding's details, if they were never confirmed), and the payment history.
 * A renewal paid now starts when the running term ends.
 */
export function PlanScreen({ tabBar }: PlanScreenProps) {
  const back = useBackTo("/account");
  return (
    <Screen width="split" tabBar={tabBar} header={<ScreenHeader title="Your plan" onBack={back} />}>
      <PlanBody />
    </Screen>
  );
}

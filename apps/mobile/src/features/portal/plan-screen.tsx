import type { ReactNode } from "react";

import { hasOwnWedding, useMe, usePortalPlan } from "@ampm/api-client";
import { formatDay, formatNearDay, type PortalPlan } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, Skeleton } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { usePlanNeeded } from "@/features/hotels/use-plan-needed";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { PaymentHistory } from "./payment-history";
import { PlanAgreements } from "./plan-agreements";
import { PlanFromWedding, usePlanToPay } from "./plan-from-wedding";
import { PlanNotice } from "./plan-notice";
import { planNotice } from "./plan-status.format";
import { PlanTerm } from "./plan-term";
import { RenewCard } from "./renew-card";
import { WeddingSummary } from "./wedding-summary";

export interface PlanScreenProps {
  readonly tabBar?: ReactNode;
}

const NO_PLAN = {
  title: "You don’t have a plan yet",
  description: "With one you see every hotel and its rates, and we talk to the hotels for you.",
} as const;

/** Before the first payment: what a plan opens, and the way to it. */
function NoPlan() {
  const planNeeded = usePlanNeeded(NO_PLAN);
  return <EmptyState {...planNeeded} testID="plan-none" />;
}

const RENEW_TEXT =
  "Your saved hotels and enquiries stay. The hotel pages and rates close until you renew.";

/** Renewing, once the term is ending or over; before that, what there is to say of the plan, if anything. */
function PlanStep({ plan }: { readonly plan: PortalPlan }) {
  const { current, renewable } = plan;
  if (!renewable || !current) return <PlanNotice plan={plan} />;
  const now = new Date();
  const isOver = current.endsAt !== null && Date.parse(current.endsAt) <= now.getTime();
  const title = current.endsAt
    ? `Your plan ${isOver ? "ended" : "ends"} on ${formatNearDay(current.endsAt, now)}`
    : "Renew your plan";
  return <RenewCard title={title} text={RENEW_TEXT} startsAfter={current.endsAt} />;
}

function PlanBody() {
  const plan = usePortalPlan();
  const goToSignIn = useGoToSignIn();
  const hasWeddingHome = hasOwnWedding(useMe().data);
  const planToPay = usePlanToPay();
  if (plan.isPending) return <Skeleton className="h-48 w-full rounded-md" testID="plan-loading" />;
  if (plan.isError) {
    return (
      <QueryErrorState
        error={plan.error}
        onRetry={() => void plan.refetch()}
        onSignIn={goToSignIn}
      />
    );
  }
  const { current, next, renewable } = plan.data;
  const hasStep = renewable || planNotice(plan.data) !== null;
  const hasNone = !current && !next;
  return (
    <PageColumns
      isSideFirst
      main={
        <>
          {current ? <PlanTerm term={current} /> : null}
          {hasNone ? hasWeddingHome ? <PlanFromWedding /> : <NoPlan /> : null}
          <PlanAgreements />
        </>
      }
      side={hasStep ? <PlanStep plan={plan.data} /> : hasNone && hasWeddingHome ? planToPay : null}
      foot={
        <>
          <PaymentHistory />
          <WeddingSummary />
        </>
      }
      testID="plan-columns"
    />
  );
}

/** "Hotel discovery, until 7 January 2027", under the title. */
function usePlanLine(): string | undefined {
  const term = usePortalPlan().data?.current;
  if (!term) return undefined;
  return term.endsAt ? `${term.planName}, until ${formatDay(term.endsAt)}` : term.planName;
}

/**
 * The subscriber's plan page, `/portal/plan` (CP-11, D-217): the current term and a waiting renewal,
 * the banner, the agreements AMPM has sent (D-240), Renew with the plan cards when the term is ending or
 * has ended (after the wedding's details, if they were never confirmed), and the payment history.
 * A renewal paid now starts when the running term ends.
 */
export function PlanScreen({ tabBar }: PlanScreenProps) {
  const back = useBackTo("/account");
  const line = usePlanLine();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader size="hero" title="Your plan" subtitle={line} onBack={back} />}
    >
      <PlanBody />
    </Screen>
  );
}

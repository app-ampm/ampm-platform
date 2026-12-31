import type { ReactNode } from "react";

import { usePlans, usePortalPlan, useWeddingDetails } from "@ampm/api-client";
import type { MeResponse, PlanPublicView } from "@ampm/core";
import { CheckList, Screen, ScreenHeader, Section } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { PastWeddingsCard } from "@/features/after-wedding/past-weddings-card";

import { AppointedView } from "./appointed-view";
import { EndedView } from "./ended-view";
import { OwnEnquiries } from "./home-links";
import { StepCard } from "./next-step-card";
import { PlanList } from "./plan-list";
import { PortalLoading } from "./portal-loading";
import { planPromise } from "./portal.format";
import { useAgreementStep } from "./use-agreement-step";
import { useAppointment } from "./use-appointment";
import { WeddingStep } from "./wedding-step";
import { WeddingSummary } from "./wedding-summary";

export interface ActivationViewProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

/** Everything the plans on sale open, each said once. */
const promisesOf = (plans: readonly PlanPublicView[]): string[] => [
  ...new Set(
    plans.flatMap(({ modules }) => modules.map(({ moduleKey }) => planPromise(moduleKey).text)),
  ),
];

/** "What you get", and why it is not free. */
function WhatYouGet({ plans }: { readonly plans: readonly PlanPublicView[] }) {
  const promises = promisesOf(plans);
  return (
    <>
      {promises.length > 0 ? (
        <Section title="What you get" testID="plan-promises">
          <CheckList size="lg" items={promises} />
        </Section>
      ) : null}
      <NotePanel
        icon="lock"
        title="Why isn’t it free?"
        text="Hotels don’t publish these rates. We ask each one, and check again before the numbers get old."
      />
    </>
  );
}

/**
 * Before hotel discovery is active (CP-11, APlans). One who said yes to full management is
 * sold nothing while AMPM sets their wedding up. A client whose plan ended, was paused or cancelled gets the page that
 * says so and renews it (`EndedView`, D-217).
 */
export function ActivationView({ me, tabBar }: ActivationViewProps) {
  const plan = usePortalPlan().data;
  const { isPending, isAppointed } = useAppointment();
  if (plan?.current) return <EndedView me={me} plan={plan} tabBar={tabBar} />;
  if (isPending) {
    return (
      <Screen width="wide" tabBar={tabBar}>
        <PortalLoading />
      </Screen>
    );
  }
  if (isAppointed) return <AppointedView me={me} tabBar={tabBar} />;
  return <PlanOffer me={me} tabBar={tabBar} />;
}

/**
 * What a plan opens and paying for it (APlans), with the wedding's details to check first (Q2, D-218). What AMPM opened
 * to them already, the hotels of a wedding it runs, stands beside it (D-311), and an agreement that waits for their yes
 * comes before the payment.
 */
function PlanOffer({ me, tabBar }: ActivationViewProps) {
  const wedding = useWeddingDetails();
  // Not known yet: neither the form nor the summary, so the page doesn't move once it is.
  const needsDetails = wedding.isError || wedding.data?.confirmedAt === null;
  const plans = usePlans().data?.items ?? [];
  const agreement = useAgreementStep();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          size="display"
          title="See every hotel, with its rates"
          subtitle={plans.length > 1 ? undefined : "One plan, with everything in it."}
        />
      }
    >
      <PageColumns
        ratio={1.2}
        isSideFirst
        main={
          <>
            {needsDetails ? <WeddingStep /> : null}
            <WhatYouGet plans={plans} />
            {needsDetails ? null : <WeddingSummary />}
            <PastWeddingsCard />
            <OwnEnquiries me={me} />
          </>
        }
        side={
          <>
            {agreement ? <StepCard {...agreement} /> : null}
            <PlanList />
          </>
        }
        testID="activation-columns"
      />
    </Screen>
  );
}

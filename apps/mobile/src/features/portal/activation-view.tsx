import type { ReactNode } from "react";

import { usePlans, usePortalPlan, useWeddingDetails } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { Screen, ScreenHeader } from "@ampm/ui";

import { PastWeddingsCard } from "@/features/after-wedding/past-weddings-card";
import { useWindowClass } from "@/navigation/use-window-class";

import { ActivationGarland } from "./activation-garland";
import { AppointedView } from "./appointed-view";
import { EndedView } from "./ended-view";
import { OwnEnquiries } from "./home-links";
import { StepCard } from "./next-step-card";
import { PlanCheckout } from "./plan-checkout";
import { PlanList, PlansOnSale } from "./plan-list";
import { PortalLoading } from "./portal-loading";
import { termWords } from "./portal.format";
import { useAgreementStep } from "./use-agreement-step";
import { useAppointment } from "./use-appointment";
import { coupleNames } from "./wedding-summary";
import { WeddingStep } from "./wedding-step";

export interface ActivationViewProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

/** "Open every hotel for a month", from the one plan on sale; without the length until it is known. */
function useOfferTitle(): string {
  const plans = usePlans().data?.items ?? [];
  const days = plans.length === 1 ? plans[0]?.termDays : null;
  return days ? `Open every hotel for ${termWords(days)}` : "Open every hotel";
}

/**
 * Before hotel discovery is active (CP-11, App-Activate and Portal-Activate). One who said yes to full management is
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
 * What a month opens, the wedding's details to check (Q2, D-218), then the payment. What AMPM opened to them already,
 * the hotels of a wedding it runs, stands before it (D-311), and an agreement that waits for their yes comes first.
 */
function PlanOffer({ me, tabBar }: ActivationViewProps) {
  const { isWide } = useWindowClass();
  const wedding = useWeddingDetails().data;
  const title = useOfferTitle();
  const agreement = useAgreementStep();
  const isConfirmed = wedding?.confirmedAt != null;
  const offered = agreement ? <StepCard {...agreement} /> : null;
  if (!isWide) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ActivationGarland weddingDone={isConfirmed} />}>
        <PastWeddingsCard />
        {offered}
        <ScreenHeader title={title} />
        <WeddingStep />
        {isConfirmed ? <PlanList /> : null}
        <OwnEnquiries me={me} />
      </Screen>
    );
  }
  const couple = wedding ? coupleNames(wedding, " and ") : "";
  const subtitle = `${couple ? `${couple}, check` : "Check"} your details, then pay once.`;
  return (
    <Screen
      width="split"
      header={<ScreenHeader size="display" title={title} subtitle={subtitle} />}
    >
      <PastWeddingsCard />
      {offered}
      <PlansOnSale>{(plans) => <PlanCheckout plans={plans} canPay={isConfirmed} />}</PlansOnSale>
      <OwnEnquiries me={me} />
    </Screen>
  );
}

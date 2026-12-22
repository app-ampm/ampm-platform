import type { ReactNode } from "react";

import { usePlans, usePortalPlan, useWeddingDetails } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { Callout, Card, Screen, ScreenHeader } from "@ampm/ui";

import { WeddingsOnHold } from "@/features/own-weddings/wedding-stop-note";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { ActivationGarland } from "./activation-garland";
import { EndedView } from "./ended-view";
import { EnquiriesLink } from "./home-links";
import { PlanCheckout } from "./plan-checkout";
import { PlanList, PlansOnSale } from "./plan-list";
import { canBrowseHotels, hasHotelAssistance, termWords } from "./portal.format";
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

/** A client who already holds some hotels, or enquiries, without the plan (an agreement, a project). */
function AlreadyYours({ me }: { readonly me: MeResponse }) {
  const link = usePageLink();
  return (
    <>
      {canBrowseHotels(me) ? (
        <Callout
          kind="indicative"
          title="Some hotels are open to you already"
          action={{ label: "Look at them", ...link("/hotels") }}
        />
      ) : null}
      {hasHotelAssistance(me) ? (
        <Card padding="none" className="px-4 py-1">
          <EnquiriesLink />
        </Card>
      ) : null}
    </>
  );
}

/**
 * Before hotel discovery is active (CP-11, App-Activate and Portal-Activate): what a month opens, the
 * wedding's details to check (Q2, D-218), then the payment. A client whose plan ended, was paused or
 * cancelled gets the page that says so and renews it (`EndedView`, D-217).
 */
export function ActivationView({ me, tabBar }: ActivationViewProps) {
  const { isWide } = useWindowClass();
  const plan = usePortalPlan().data;
  const wedding = useWeddingDetails().data;
  const title = useOfferTitle();
  if (plan?.current) return <EndedView me={me} plan={plan} tabBar={tabBar} />;
  const isConfirmed = wedding?.confirmedAt != null;
  if (!isWide) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ActivationGarland weddingDone={isConfirmed} />}>
        <WeddingsOnHold />
        <ScreenHeader title={title} />
        <WeddingStep />
        {isConfirmed ? <PlanList /> : null}
        <AlreadyYours me={me} />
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
      <WeddingsOnHold />
      <PlansOnSale>{(plans) => <PlanCheckout plans={plans} canPay={isConfirmed} />}</PlansOnSale>
      <AlreadyYours me={me} />
    </Screen>
  );
}

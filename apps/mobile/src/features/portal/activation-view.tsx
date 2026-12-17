import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { usePortalPlan, useWeddingDetails } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { Callout, Columns, Screen, ScreenHeader, Stack, useLayoutAt } from "@ampm/ui";

import { ActivationPayment } from "./activation-payment";
import { ActivationSteps } from "./activation-steps";
import { EnquiriesPanel } from "./enquiries-panel";
import { PaymentHistory } from "./payment-history";
import { PlanNotice } from "./plan-notice";
import { canBrowseHotels, greeting, hasHotelAssistance } from "./portal.format";
import { WeddingSummary } from "./wedding-summary";

export interface ActivationViewProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

/**
 * Before hotel discovery is active (CP-11, D2): where the client stands, the plans with their payment
 * and, for a client who already holds them, the hotels in reach and the hotel requests. From 1024 the
 * page is D2's two columns (1 : 1.1): the header, steps and notices beside the payment card. A client
 * whose plan lapsed (ended, paused, cancelled) renews here: the banner replaces the steps and their
 * receipts follow (D-217). Before the plans comes the "Your wedding" step (Q2, D-218); once it is done
 * D2's "Your wedding" panel shows the details with the way to change them. A phone keeps the requests
 * under the plans, so they join the left column only when the columns stand side by side.
 */
export function ActivationView({ me, tabBar }: ActivationViewProps) {
  const isDesktop = useLayoutAt("lg");
  const plan = usePortalPlan().data;
  // A client whose plan ended, was paused or cancelled renews here: the banner and their receipts (D-217).
  const lapsed = plan?.current ? plan : null;
  const weddingDone = useWeddingDetails().data?.confirmedAt != null;
  const enquiries = hasHotelAssistance(me) ? <EnquiriesPanel /> : null;
  return (
    <Screen width="wide" tabBar={tabBar}>
      {/* D2's 24 between the columns; stacked, the screen's own 16 between panels. */}
      <Columns ratios={[1, 1.1]} gap={isDesktop ? 6 : 4} testID="activation-columns">
        <Stack gap={4}>
          <ScreenHeader
            eyebrow={greeting(me.principal.name)}
            title={lapsed ? "Renew your plan" : "Activate hotel discovery"}
          />
          {lapsed ? <PlanNotice plan={lapsed} /> : <ActivationSteps weddingDone={weddingDone} />}
          <WeddingSummary />
          <BrowseCallout me={me} />
          {isDesktop ? enquiries : null}
          {lapsed ? <PaymentHistory /> : null}
        </Stack>
        <ActivationPayment />
      </Columns>
      {isDesktop ? null : enquiries}
    </Screen>
  );
}

/** A demo, project or agreement principal reaches its own scoped set without a full subscription. */
function BrowseCallout({ me }: { readonly me: MeResponse }) {
  const router = useRouter();
  if (!canBrowseHotels(me)) return null;
  return (
    <Callout
      kind="indicative"
      title="Explore the hotels available to you"
      action={{ label: "Browse hotels", onPress: () => router.push("/hotels") }}
    />
  );
}

import type { ReactNode } from "react";
import { View } from "react-native";

import type { MeResponse, PlanPublicView, PortalPlan, SubscriptionClientView } from "@ampm/core";
import { clientAmount } from "@ampm/core";
import { Artwork, Card, Screen, Stack, Text, formatMoney } from "@ampm/ui";

import { PicturePage } from "@/components/picture-page";
import { WeddingsOnHold } from "@/features/own-weddings/wedding-stop-note";
import { useWindowClass } from "@/navigation/use-window-class";

import { PaymentHistory } from "./payment-history";
import { PlanAction } from "./plan-action";
import { PlanList, PlansOnSale } from "./plan-list";
import { endedWords } from "./plan-status.format";
import { hasHotelAssistance, termWords } from "./portal.format";
import { StillYours } from "./still-yours";
import { usePlanPurchase } from "./use-plan-purchase";
import { WeddingHotelsCallout } from "./wedding-hotels-callout";

export interface EndedViewProps {
  readonly me: MeResponse;
  readonly plan: PortalPlan;
  readonly tabBar?: ReactNode;
}

/** The lone plan's button: "Renew for ₹50,000", and what another one gives. */
function RenewLone({ plan }: { readonly plan: PlanPublicView }) {
  const purchase = usePlanPurchase(plan.id, plan.name);
  const price = formatMoney(clientAmount(plan.price.minor, plan.price.currency)).text;
  return (
    <Stack gap={3}>
      <PlanAction purchase={purchase} label={`Renew for ${price}`} noteClassName="text-left" />
      {plan.termDays === null || purchase.phase !== "idle" ? null : (
        <Text tone="muted">{`${termWords(plan.termDays).replace(/^a /, "Another ")}, from the day you pay.`}</Text>
      )}
    </Stack>
  );
}

function Renew() {
  return (
    <PlansOnSale>
      {([only, ...others]) =>
        only && others.length === 0 ? <RenewLone plan={only} /> : <PlanList />
      }
    </PlansOnSale>
  );
}

/** What ended, what stays and the way back in. A paused plan is AMPM's to open, so it offers no payment. */
function EndedWords({ term }: { readonly term: SubscriptionClientView }) {
  const words = endedWords(term);
  return (
    <Stack gap={4}>
      <Text variant="title" className="text-3xl md:text-5xl">
        {words.title}
      </Text>
      <Text tone="muted" className="md:text-lg">
        {words.body}
      </Text>
      {words.canBuy ? <Renew /> : null}
    </Stack>
  );
}

function PhoneEnded({ me, term, tabBar }: Pick<EndedViewProps, "me" | "tabBar"> & TermProps) {
  return (
    <PicturePage
      sheet="night"
      picture={<Artwork name="haveli" className="absolute inset-0" />}
      tabBar={tabBar}
    >
      <WeddingsOnHold />
      <WeddingHotelsCallout me={me} />
      <EndedWords term={term} />
      <StillYours canAsk={hasHotelAssistance(me)} />
      <PaymentHistory hidesWhenEmpty />
    </PicturePage>
  );
}

function DeskEnded({ me, term }: Pick<EndedViewProps, "me"> & TermProps) {
  return (
    <Screen width="split">
      <WeddingsOnHold />
      <WeddingHotelsCallout me={me} />
      <Card tone="paper" padding="none" className="md:flex-row">
        <Artwork name="dunes" className="min-h-96 flex-1" />
        <View className="flex-1 justify-center p-8 lg:p-11">
          <EndedWords term={term} />
        </View>
      </Card>
      <StillYours canAsk={hasHotelAssistance(me)} />
      <PaymentHistory hidesWhenEmpty />
    </Screen>
  );
}

interface TermProps {
  readonly term: SubscriptionClientView;
}

/**
 * The client's home once their plan is over (CP-11, D-217, App-Ended and Portal-Ended): it says so, says
 * what stays theirs to read, and renews it. A plan AMPM paused or cancelled says that instead.
 */
export function EndedView({ me, plan, tabBar }: EndedViewProps) {
  const { isWide } = useWindowClass();
  if (!plan.current) return null;
  return isWide ? (
    <DeskEnded me={me} term={plan.current} />
  ) : (
    <PhoneEnded me={me} term={plan.current} tabBar={tabBar} />
  );
}

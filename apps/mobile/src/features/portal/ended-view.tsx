import type { ReactNode } from "react";

import type { MeResponse, PlanPublicView, PortalPlan, SubscriptionClientView } from "@ampm/core";
import { clientAmount } from "@ampm/core";
import { Screen, Stack, Text, formatMoney } from "@ampm/ui";

import { PastWeddingsCard } from "@/features/after-wedding/past-weddings-card";

import { PaymentHistory } from "./payment-history";
import { PlanAction } from "./plan-action";
import { PlanList, PlansOnSale } from "./plan-list";
import { endedWords } from "./plan-status.format";
import { hasHotelAssistance, termWords } from "./portal.format";
import { StillYours } from "./still-yours";
import { usePlanPurchase } from "./use-plan-purchase";
import { WeddingFirst } from "./wedding-step";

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
      {words.canBuy ? (
        <WeddingFirst>
          <Renew />
        </WeddingFirst>
      ) : null}
    </Stack>
  );
}

function EndedPage({ me, term, tabBar }: Pick<EndedViewProps, "me" | "tabBar"> & TermProps) {
  return (
    <Screen width="split" tabBar={tabBar}>
      <EndedWords term={term} />
      <PastWeddingsCard />
      <StillYours canAsk={hasHotelAssistance(me)} />
      <PaymentHistory hidesWhenEmpty />
    </Screen>
  );
}

interface TermProps {
  readonly term: SubscriptionClientView;
}

/**
 * The client's home once their plan is over (CP-11, D-217, AmEnded and AEnded): it says so, says
 * what stays theirs to read, and renews it. A plan AMPM paused or cancelled says that instead.
 */
export function EndedView({ me, plan, tabBar }: EndedViewProps) {
  if (!plan.current) return null;
  return <EndedPage me={me} term={plan.current} tabBar={tabBar} />;
}

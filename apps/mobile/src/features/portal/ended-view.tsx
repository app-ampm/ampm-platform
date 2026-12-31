import type { ReactNode } from "react";

import type { MeResponse, PortalPlan, SubscriptionClientView } from "@ampm/core";
import { Screen, ScreenHeader, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { PastWeddingsCard } from "@/features/after-wedding/past-weddings-card";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";

import { PaymentHistory } from "./payment-history";
import { endedWords } from "./plan-status.format";
import { hasHotelAssistance } from "./portal.format";
import { RenewCard } from "./renew-card";
import { StillYours } from "./still-yours";

export interface EndedViewProps {
  readonly me: MeResponse;
  readonly plan: PortalPlan;
  readonly tabBar?: ReactNode;
}

interface EndedPageProps extends Pick<EndedViewProps, "me" | "tabBar"> {
  readonly term: SubscriptionClientView;
}

function EndedPage({ me, term, tabBar }: EndedPageProps) {
  const { title, line, again } = endedWords(term, new Date());
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader size="display" title={title} subtitle={line} />}
    >
      <PageColumns
        isSideFirst
        main={
          <>
            <StillYours canAsk={hasHotelAssistance(me)} />
            <PastWeddingsCard />
          </>
        }
        side={
          <>
            {again ? <RenewCard {...again} /> : <AskAmpmButton about={{}} label="Talk to AMPM" />}
            {again ? (
              <Text className="text-sm">Not looking any more? You don’t need to do anything.</Text>
            ) : null}
          </>
        }
        foot={<PaymentHistory hidesWhenEmpty />}
        testID="ended-columns"
      />
    </Screen>
  );
}

/**
 * The client's home once their plan is over (CP-11, D-217, AEnded): it says so, says
 * what stays theirs to read, and renews it. A plan AMPM paused or cancelled says that instead.
 */
export function EndedView({ me, plan, tabBar }: EndedViewProps) {
  if (!plan.current) return null;
  return <EndedPage me={me} term={plan.current} tabBar={tabBar} />;
}

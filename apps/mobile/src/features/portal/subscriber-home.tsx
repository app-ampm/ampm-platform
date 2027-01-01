import type { ReactNode } from "react";

import { usePortalPlan } from "@ampm/api-client";
import { formatNearDay, type MeResponse } from "@ampm/core";
import { Screen, ScreenHeader } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { PastWeddingsCard } from "@/features/after-wedding/past-weddings-card";
import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { dayGreeting } from "@/lib/day-greeting";
import { useWindowClass } from "@/navigation/use-window-class";

import { HomeEnquiries } from "./home-enquiries";
import { ChatCard } from "./home-links";
import { HomeLoading } from "./home-loading";
import { HomePlanningCard } from "./home-planning-card";
import { HomeSavedHotels } from "./home-saved-hotels";
import { nextStep } from "./next-step";
import { NextStepCard, StepCard } from "./next-step-card";
import { PlanPanel } from "./plan-panel";
import { firstName, hasHotelAssistance } from "./portal.format";
import { StartPlaces } from "./start-places";
import { StartSteps } from "./start-steps";
import { useAgreementStep } from "./use-agreement-step";
import { useVenueSearch } from "./use-venue-search";
import { useYourHotels, type YourHotels } from "./use-your-hotels";
import { VenueSearchCard } from "./venue-search-card";

export interface SubscriberHomeProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

interface WelcomeHeaderProps {
  readonly name: string;
  readonly endsAt: string | null | undefined;
}

/** "Welcome, Ishika" and until when their plan is open, before they have kept or asked anything. */
function WelcomeHeader({ name, endsAt }: WelcomeHeaderProps) {
  const first = firstName(name);
  const open = endsAt ? `Your plan is open until ${formatNearDay(endsAt, new Date())}. ` : "";
  return (
    <ScreenHeader
      size="hero"
      title={first ? `Welcome, ${first}` : "Welcome"}
      subtitle={`${open}Tell us three things and see what fits.`}
    />
  );
}

interface StepProps {
  readonly yours: YourHotels;
  readonly canAsk: boolean;
}

/** The home's one ivory card: an agreement to accept, hotels nobody has asked yet, else what AMPM can do beyond them. */
function HomeStep({ yours, canAsk }: StepProps) {
  const agreement = useAgreementStep();
  if (agreement) return <StepCard {...agreement} />;
  const step = nextStep(yours.saved, yours.enquiries, canAsk, new Date());
  return step?.kind === "ask" ? <NextStepCard step={step} /> : <HomePlanningCard />;
}

/** What stands under the ivory card: the plan, what they had before, and the ways to be told and to ask. */
function HomeFoot() {
  const { isWide } = useWindowClass();
  return (
    <>
      <PlanPanel />
      <PastWeddingsCard />
      <PushOfferCard />
      {isWide ? null : <ChatCard />}
    </>
  );
}

/**
 * The client's home once hotel discovery is active (CP-01, AHomeSub): the search, what the hotels said with what needs
 * an answer first, the hotels they kept, then the one thing to do next and their plan. Before they have kept or asked
 * anything it is their welcome instead (AStart): the places to start from and how a hotel is found. An agreement AMPM
 * waits for them to accept comes before the rest on a phone (D-344).
 */
export function SubscriberHome({ me, tabBar }: SubscriberHomeProps) {
  const canAsk = hasHotelAssistance(me);
  const search = useVenueSearch(canAsk);
  const yours = useYourHotels(canAsk);
  const plan = usePortalPlan();
  const hasAgreement = useAgreementStep() !== null;
  if (yours.isPending || plan.isPending) {
    return (
      <Screen width="wide" tabBar={tabBar}>
        <HomeLoading />
      </Screen>
    );
  }
  const { name } = me.principal;
  const isEmpty = yours.saved.length === 0 && yours.enquiries.length === 0;
  const isFirstVisit = isEmpty && !yours.isError;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        isFirstVisit ? (
          <WelcomeHeader name={name} endsAt={plan.data?.current?.endsAt} />
        ) : (
          <ScreenHeader size="display" title={dayGreeting(new Date(), name)} />
        )
      }
    >
      <VenueSearchCard search={search} />
      <PageColumns
        isSideFirst={hasAgreement}
        main={
          <>
            {isFirstVisit ? <StartPlaces /> : null}
            <HomeEnquiries yours={yours} />
            <HomeSavedHotels saved={yours.saved} />
          </>
        }
        side={
          <>
            {isFirstVisit ? <StartSteps canAsk={canAsk} /> : null}
            {isFirstVisit && !hasAgreement ? null : <HomeStep yours={yours} canAsk={canAsk} />}
          </>
        }
        foot={<HomeFoot />}
        testID="home-panels"
      />
    </Screen>
  );
}

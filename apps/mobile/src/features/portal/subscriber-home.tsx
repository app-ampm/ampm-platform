import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { Pressable } from "react-native";

import type { MeResponse } from "@ampm/core";
import {
  Avatar,
  Columns,
  Row,
  Screen,
  ScreenHeader,
  Stack,
  Text,
  cn,
  focusRingStyles,
} from "@ampm/ui";

import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { useWindowClass } from "@/navigation/use-window-class";

import { ChatCard } from "./home-links";
import { HomeLoading } from "./home-loading";
import { HomePlanNotice } from "./home-plan-notice";
import { isAnswerDue, nextStep, type NextStep } from "./next-step";
import { NextStepCard } from "./next-step-card";
import { PlanLine } from "./plan-line";
import { greeting, hasHotelAssistance } from "./portal.format";
import { StartPlaces } from "./start-places";
import { useVenueSearch } from "./use-venue-search";
import { useYourHotels } from "./use-your-hotels";
import { VenueHero } from "./venue-hero";
import { VenueSearchCard } from "./venue-search-card";
import { YourHotelsArches } from "./your-hotels-arches";
import { YourHotelsCard } from "./your-hotels-card";

export interface SubscriberHomeProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

/** A phone's greeting with the way to the account, and the page's question under it. */
function PhoneHeader({ name }: { readonly name: string }) {
  const router = useRouter();
  return (
    <Stack gap={1}>
      <Row justify="between" align="center" gap={3} className="min-h-touch">
        <Text variant="eyebrow" className="text-base">
          {greeting(name) ?? "Hello"}
        </Text>
        {name.trim() === "" ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Your account"
            onPress={() => router.navigate("/account")}
            className={cn("rounded-full active:opacity-80", focusRingStyles)}
          >
            <Avatar name={name} />
          </Pressable>
        )}
      </Row>
      <ScreenHeader title="Where will it happen?" />
    </Stack>
  );
}

/** Whether the step is a proposal they can still answer, which comes before anything else on the page. */
const needsAnswer = (step: NextStep | null, now: Date): boolean =>
  step?.kind === "proposal" && isAnswerDue(step.enquiry, now);

function PhoneHome({ me, tabBar }: SubscriberHomeProps) {
  const canAsk = hasHotelAssistance(me);
  const search = useVenueSearch(canAsk);
  const yours = useYourHotels(canAsk);
  const now = new Date();
  const step = nextStep(yours.saved, yours.enquiries, canAsk, now);
  // A phone's one gold card is what waits for their answer; the rest is a tab away.
  const proposal = step?.kind === "proposal" ? <NextStepCard step={step} /> : null;
  const isFirst = needsAnswer(step, now);
  const header = <PhoneHeader name={me.principal.name} />;
  if (yours.isPending) {
    return (
      <Screen width="wide" tabBar={tabBar} header={header}>
        <HomeLoading />
      </Screen>
    );
  }
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      {isFirst ? proposal : null}
      <VenueSearchCard search={search} />
      <PlanLine />
      <HomePlanNotice />
      <YourHotelsArches yours={yours} />
      {isFirst ? null : proposal}
      <PushOfferCard />
      <StartPlaces />
      <ChatCard />
    </Screen>
  );
}

function DeskHome({ me }: { readonly me: MeResponse }) {
  const { isDesktop } = useWindowClass();
  const canAsk = hasHotelAssistance(me);
  const search = useVenueSearch(canAsk);
  const yours = useYourHotels(canAsk);
  const now = new Date();
  const step = yours.isPending ? null : nextStep(yours.saved, yours.enquiries, canAsk, now);
  const showsYours = yours.isPending || yours.hotels.length > 0;
  const hotels = showsYours ? (
    <YourHotelsCard key="hotels" yours={yours} className="lg:flex-1" />
  ) : null;
  const card = step ? <NextStepCard key="step" step={step} className="lg:flex-1" /> : null;
  return (
    <Screen width="split">
      <VenueHero name={me.principal.name} search={search} />
      <HomePlanNotice />
      <Columns ratios={showsYours && step ? [2.8, 1] : [1]} gap={5.5} testID="home-panels">
        {/* The board has them side by side; stacked, a proposal to answer comes before their hotels. */}
        {!isDesktop && needsAnswer(step, now) ? [card, hotels] : [hotels, card]}
      </Columns>
      <StartPlaces />
    </Screen>
  );
}

/**
 * The client's home once hotel discovery is active (CP-01, App-FindVenue and Portal-Start): where the
 * wedding will happen, the hotels they kept with what each hotel said, the one thing to do next, and the
 * places to start from. A proposal that needs their answer comes first on a phone, and above their hotels
 * wherever the two are stacked. A phone adds the plan's days and the chat, which the portal's navigation
 * carries from 768.
 */
export function SubscriberHome({ me, tabBar }: SubscriberHomeProps) {
  const { isWide } = useWindowClass();
  return isWide ? <DeskHome me={me} /> : <PhoneHome me={me} tabBar={tabBar} />;
}

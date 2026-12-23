import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useClientFunctions, useClientWedding } from "@ampm/api-client";
import type { ClientWeddingView, MeResponse } from "@ampm/core";
import { Card, Columns, Grid, Screen, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { useApprovalsToAnswer } from "@/features/approvals/use-waiting-approvals";
import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { WhatsNew } from "@/features/notifications/whats-new";
import { FamilyFunctionCard } from "@/features/own-weddings/family-function-card";
import { FunctionTiles } from "@/features/own-weddings/function-tiles";
import { standingFunctions } from "@/features/own-weddings/family-function.format";
import { mainWedding } from "@/features/own-weddings/own-wedding.format";
import { SetupCard } from "@/features/own-weddings/setup-card";
import { TeamCard } from "@/features/own-weddings/team-card";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingChoice } from "@/features/own-weddings/wedding-choice";
import { DeskWeddingHero, PhoneWeddingHero } from "@/features/own-weddings/wedding-hero";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";
import { useRequestToAnswer } from "@/features/requests/use-request-to-answer";
import { useWindowClass } from "@/navigation/use-window-class";

import { AccountAvatar } from "./account-avatar";
import { ApprovalStepCard } from "./approval-step-card";
import { HomeChatButton } from "./home-chat-button";
import { needsAnswer, nextStep } from "./next-step";
import { NextStepCard } from "./next-step-card";
import { hasHotelAssistance } from "./portal.format";
import { RequestStepCard } from "./request-step-card";
import { useEnquiryStatus } from "./use-enquiry-status";
import { useYourHotels } from "./use-your-hotels";

/**
 * The one thing that needs their own answer: what AMPM asked the wedding's family to approve, the soonest
 * first, then what it asked about a request of theirs, or a proposal on an enquiry that isn't part of the
 * wedding. Null when nothing does.
 */
function useWaiting(me: MeResponse) {
  const { saved, enquiries, isPending } = useYourHotels(hasHotelAssistance(me));
  const { isDue } = useEnquiryStatus();
  const now = new Date();
  const step = nextStep(saved, enquiries, false, now, (enquiry) => !isDue(enquiry, now));
  const approvals = useApprovalsToAnswer();
  const request = useRequestToAnswer();
  const card = (className?: string) => {
    if (approvals.length > 0) return <ApprovalStepCard {...{ approvals, className }} />;
    if (request) return <RequestStepCard {...{ ...request, className }} />;
    return step && needsAnswer(step, now) ? <NextStepCard {...{ step, className }} /> : null;
  };
  return { isPending, card };
}

/** The functions in their colours: tiles across a phone, cards in rows on anything wider. */
function Functions({ wedding }: { readonly wedding: ClientWeddingView }) {
  const { isWide } = useWindowClass();
  const functions = useClientFunctions(wedding.id);
  if (functions.isPending) return <Skeleton className="h-30 w-full rounded-xl md:h-96" />;
  if (functions.isError) {
    return (
      <SectionError
        title="Your functions"
        error={functions.error}
        onRetry={() => void functions.refetch()}
      />
    );
  }
  const standing = standingFunctions(functions.data.items);
  if (standing.length === 0) {
    // While it is being set up the welcome card says so already.
    return wedding.status === "setup" ? null : (
      <Card testID="functions-none">
        <Text tone="muted">Your functions show here once their days are set.</Text>
      </Card>
    );
  }
  if (!isWide) return <FunctionTiles projectId={wedding.id} functions={standing} />;
  return (
    <Grid columns={{ md: 2, lg: standing.length === 4 ? 4 : 3 }} gap={5.5} testID="function-cards">
      {standing.map((fn) => (
        <FamilyFunctionCard key={fn.id} projectId={wedding.id} fn={fn} />
      ))}
    </Grid>
  );
}

interface HomeProps {
  readonly me: MeResponse;
  readonly wedding: ClientWeddingView;
  /** Which of their weddings, for a family on more than one. */
  readonly choice: ReactNode;
}

function PhoneHome({ me, wedding, choice, tabBar }: HomeProps & { readonly tabBar?: ReactNode }) {
  const { isPending, card } = useWaiting(me);
  const stop = useWeddingStops()(wedding.id);
  const team = useClientWedding(wedding.id).data?.team ?? [];
  return (
    <Screen
      width="full"
      edges="bleed"
      tabBar={tabBar}
      contentClassName="gap-4 px-0 pt-0"
      testID="wedding-home"
    >
      <PhoneWeddingHero wedding={wedding}>
        <AccountAvatar name={me.principal.name} />
        <HomeChatButton />
      </PhoneWeddingHero>
      {/* The board's first card laps over the foot of the water. */}
      <Stack gap={4} className="-mt-4 px-4.5">
        {isPending ? (
          <Skeleton className="h-48 w-full rounded-xl" testID="home-loading" />
        ) : (
          <>
            {choice}
            <WeddingStopNote stop={stop} />
            {card()}
            {wedding.status === "setup" ? <SetupCard /> : null}
            <Functions wedding={wedding} />
            <TeamCard weddingId={wedding.id} team={team} isList={false} />
            <PushOfferCard />
          </>
        )}
      </Stack>
    </Screen>
  );
}

function DeskHome({ me, wedding, choice }: HomeProps) {
  const { card } = useWaiting(me);
  const stop = useWeddingStops()(wedding.id);
  const detail = useClientWedding(wedding.id);
  const first = card("grow") ?? (wedding.status === "setup" ? <SetupCard /> : null);
  return (
    <Screen width="split" testID="wedding-home">
      {choice}
      <WeddingStopNote stop={stop} />
      <Columns ratios={[2.35, 1]} gap={5.5}>
        <DeskWeddingHero wedding={wedding} />
        <View className="grow gap-5.5">
          {first}
          {detail.isPending ? <Skeleton className="h-64 w-full rounded-3xl" /> : null}
          <TeamCard weddingId={wedding.id} team={detail.data?.team ?? []} isList className="grow" />
        </View>
      </Columns>
      <Functions wedding={wedding} />
      <WhatsNew />
    </Screen>
  );
}

export interface WeddingHomeProps {
  readonly me: MeResponse;
  /** One, in all but a few cases; never none. */
  readonly weddings: readonly [ClientWeddingView, ...ClientWeddingView[]];
  readonly tabBar?: ReactNode;
}

/**
 * The client's home once AMPM plans their wedding (CP-20, Main and Portal-Home, D-315): the couple's names
 * under the palace and the days left on the moon, then what waits for their answer, the functions in their
 * colours, and who at AMPM runs it. While it is being set up it says what is coming; on hold or finished, it
 * says so first. Finding a hotel keeps its own tab.
 */
export function WeddingHome({ me, weddings, tabBar }: WeddingHomeProps) {
  const { isWide } = useWindowClass();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const wedding =
    weddings.find(({ id }) => id === chosenId) ?? mainWedding(weddings) ?? weddings[0];
  const choice = <WeddingChoice weddings={weddings} chosenId={wedding.id} onChoose={setChosenId} />;
  const home = { me, wedding, choice };
  return isWide ? <DeskHome {...home} /> : <PhoneHome {...home} tabBar={tabBar} />;
}

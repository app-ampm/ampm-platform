import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { isFeatureOn, useClientFunctions, useClientWedding } from "@ampm/api-client";
import {
  isWeddingOver,
  WEDDING_DAY_FEATURE,
  type ClientWeddingView,
  type MeResponse,
} from "@ampm/core";
import { Card, Columns, Grid, Screen, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { AfterHome } from "@/features/after-wedding/after-home";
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
import { useWindowClass } from "@/navigation/use-window-class";

import { AccountAvatar } from "./account-avatar";
import { HomeChatButton } from "./home-chat-button";
import { useWaitingCard } from "./use-waiting-card";
import { useIsWithoutTheDay, WeddingWithoutSignal } from "./wedding-without-signal";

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
  const { isPending, card } = useWaitingCard(me, wedding);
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
  const { card } = useWaitingCard(me, wedding);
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
  /** The one the address names, from a notice or an email. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * The client's home once AMPM plans their wedding (CP-20, Main and Portal-Home, D-315): the couple's names
 * under the palace and the days left on the moon, then what waits for their answer, the functions in their
 * colours, and who at AMPM runs it. While it is being set up it says what is coming; on hold or finished, it
 * says so first. From the start of closing it is about what is over (`AfterHome`, D-428). On a phone that is cut
 * off before it could read the day, what it keeps of the wedding (D-417). Finding a hotel keeps its own tab.
 */
export function WeddingHome({ me, weddings, weddingId, tabBar }: WeddingHomeProps) {
  const { isWide } = useWindowClass();
  const isWithoutTheDay = useIsWithoutTheDay();
  const [pressed, setPressed] = useState<{ id: string; at: string | undefined } | null>(null);
  // A choice holds until another address opens the page.
  const chosenId = pressed && pressed.at === weddingId ? pressed.id : weddingId;
  const wedding =
    weddings.find(({ id }) => id === chosenId) ?? mainWedding(weddings) ?? weddings[0];
  const choose = (id: string): void => setPressed({ id, at: weddingId });
  const choice = <WeddingChoice weddings={weddings} chosenId={wedding.id} onChoose={choose} />;
  if (isWithoutTheDay) return <WeddingWithoutSignal {...{ wedding, choice, tabBar }} />;
  if (isFeatureOn(me, WEDDING_DAY_FEATURE) && isWeddingOver(wedding.status)) {
    return <AfterHome {...{ me, wedding, choice, tabBar }} />;
  }
  const home = { me, wedding, choice };
  return isWide ? <DeskHome {...home} /> : <PhoneHome {...home} tabBar={tabBar} />;
}

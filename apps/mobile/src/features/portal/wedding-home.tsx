import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { isFeatureOn, useClientFunctions, useClientWedding } from "@ampm/api-client";
import {
  isWeddingOver,
  WEDDING_DAY_FEATURE,
  type ClientWeddingView,
  type MeResponse,
} from "@ampm/core";
import {
  Band,
  Columns,
  Screen,
  Section,
  SectionError,
  Skeleton,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { AfterHome } from "@/features/after-wedding/after-home";
import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { WhatsNew } from "@/features/notifications/whats-new";
import { standingFunctions } from "@/features/own-weddings/family-function.format";
import { FunctionDays } from "@/features/own-weddings/function-days";
import { mainWedding } from "@/features/own-weddings/own-wedding.format";
import { SetupCard } from "@/features/own-weddings/setup-card";
import { TeamCard } from "@/features/own-weddings/team-card";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingChoice } from "@/features/own-weddings/wedding-choice";
import { WeddingHero } from "@/features/own-weddings/wedding-hero";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";

import { AccountAvatar } from "./account-avatar";
import { HomeApprovals } from "./home-approvals";
import { HomeChatButton } from "./home-chat-button";
import { useWaitingCard } from "./use-waiting-card";
import { useIsWithoutTheDay, WeddingWithoutSignal } from "./wedding-without-signal";

/** The functions, day by day. */
function Functions({ wedding }: { readonly wedding: ClientWeddingView }) {
  const functions = useClientFunctions(wedding.id);
  if (functions.isPending) return <Skeleton className="h-80 w-full rounded-md" />;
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
  if (standing.length > 0) return <FunctionDays projectId={wedding.id} functions={standing} />;
  return <Text tone="muted">Your functions show here once their days are set.</Text>;
}

/** Where a wedding still being set up says what is coming, its functions are part of that. */
function WhereItHappens({ wedding }: { readonly wedding: ClientWeddingView }) {
  const isWide = useLayoutAt("md");
  const isSettingUp = wedding.status === "setup";
  const items = useClientFunctions(wedding.id).data?.items;
  if (isSettingUp && (!items || standingFunctions(items).length === 0)) return null;
  const Part = isWide ? Panel : Section;
  return (
    <Part title="Where everything happens" testID="wedding-functions">
      <Functions wedding={wedding} />
    </Part>
  );
}

interface HomeProps {
  readonly me: MeResponse;
  readonly wedding: ClientWeddingView;
  /** Which of their weddings, for a family on more than one. */
  readonly choice: ReactNode;
}

/** What waits for them: an invoice due first, all that needs their yes, or the one other thing. */
function Waiting({ me, wedding }: Pick<HomeProps, "me" | "wedding">) {
  const isWide = useLayoutAt("md");
  const { isPending, approvals, step } = useWaitingCard(me, wedding, isWide ? "band" : "card");
  if (isPending) return <Skeleton className="h-64 w-full rounded-md" testID="home-loading" />;
  return (
    <>
      {step}
      <HomeApprovals approvals={approvals} />
      {wedding.status === "setup" ? <SetupCard /> : null}
    </>
  );
}

/** Beside the functions: what is new, who runs it, and the offer to be told on this device. */
function HomeSide({ me, wedding }: Pick<HomeProps, "me" | "wedding">) {
  const isWide = useLayoutAt("md");
  const detail = useClientWedding(wedding.id);
  const hasStep = useWaitingCard(me, wedding, "band").step !== null;
  return (
    <View className="gap-6 lg:gap-5">
      {isWide ? <WhatsNew isIvory={!hasStep} /> : null}
      {detail.isPending ? <Skeleton className="h-64 w-full rounded-md" /> : null}
      <TeamCard weddingId={wedding.id} team={detail.data?.team ?? []} isMain={!hasStep} />
      <PushOfferCard />
    </View>
  );
}

function Home({ me, wedding, choice, tabBar }: HomeProps & { readonly tabBar?: ReactNode }) {
  const isDesk = useLayoutAt("lg");
  const stop = useWeddingStops()(wedding.id);
  return (
    <Screen
      width="bands"
      edges={isDesk ? "inset" : "bleed"}
      tabBar={tabBar}
      contentClassName="gap-0 px-0 pt-0"
      testID="wedding-home"
    >
      <WeddingHero wedding={wedding}>
        <AccountAvatar name={me.principal.name} />
        <HomeChatButton />
      </WeddingHero>
      <Band columnClassName="gap-9 pt-3.5 pb-9 md:pt-8 lg:gap-12 lg:pb-14">
        {choice}
        <WeddingStopNote stop={stop} />
        <Waiting me={me} wedding={wedding} />
        <Columns ratios={[2.05, 1]} gap={5} stackedGap={9} align="start">
          <WhereItHappens wedding={wedding} />
          <HomeSide me={me} wedding={wedding} />
        </Columns>
      </Band>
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
 * The client's home once AMPM plans their wedding (CP-20, APortal, D-315): the couple's names and the days left on
 * their photograph, then what needs their yes, the functions day by day, what is new, and who at AMPM runs it. While it is being set up it says what is coming; on hold or finished, it
 * says so first. From the start of closing it is about what is over (`AfterHome`, D-428). On a phone that is cut
 * off before it could read the day, what it keeps of the wedding (D-417). Finding a hotel keeps its own tab.
 */
export function WeddingHome({ me, weddings, weddingId, tabBar }: WeddingHomeProps) {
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
    return <AfterHome {...{ wedding, choice, tabBar }} />;
  }
  return <Home {...{ me, wedding, choice, tabBar }} />;
}

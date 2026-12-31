import { useState, type ReactNode } from "react";

import {
  useChatConsole,
  useConversations,
  useMe,
  useStaffAccess,
  useStaffDashboard,
  useTeamRequestCounts,
  type CursorListResult,
} from "@ampm/api-client";
import type { ConversationView, MeResponse } from "@ampm/core";
import { Band, Button, QueryErrorState, Screen, useLayoutAt } from "@ampm/ui";

import { viewQuery } from "@/features/chat-console/console.format";
import { HomeWithoutSignal } from "@/features/day-phone/home-without-signal";
import { useWelcome } from "@/features/help/use-welcome";
import { WelcomeCard } from "@/features/help/welcome-card";
import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { NewLeadSheet } from "@/features/sales/new-lead-sheet";
import { useYoursToday } from "@/features/tasks/yours-today";
import { useTeamRequestPermissions } from "@/features/wedding-requests/use-team-request-permissions";
import { useGoToSignIn } from "@/navigation/sign-in";
import { SignOutButton } from "@/navigation/sign-out-button";
import type { StaffAreaKey } from "@/navigation/staff-area.types";
import { hasStaffArea, staffAreasFor } from "@/navigation/staff-areas";
import { hasTeamLook } from "@/navigation/team-look";

import { DashboardBody, DashboardLoading, DAY_SIGN_IN } from "./dashboard-body";
import { chatSummary, greeting, today, type ChatSummary } from "./dashboard.format";
import { HomeHero } from "./home-hero";
import { NextFunction } from "./next-function";
import { TeamHome } from "./team-home";

const CREATE_LEAD = "crm.leads.create";

/** The open conversations, once they have loaded; null while they load or when they cannot. */
function summaryOf(
  conversations: CursorListResult<ConversationView>,
  alertMinutes: number,
): ChatSummary | null {
  if (conversations.isPending || conversations.isError) return null;
  return chatSummary(conversations.items, conversations.hasMore, alertMinutes, new Date());
}

/** Reads the chats that wait for AMPM, as the inbox and the menu count them, for a role whose areas include live chat. */
function WithChats({ children }: { readonly children: (chats: ChatSummary | null) => ReactNode }) {
  const conversations = useConversations(viewQuery("waiting"));
  const alertMinutes = useChatConsole().data?.unassignedAlertMinutes ?? 15;
  return children(summaryOf(conversations, alertMinutes));
}

function DashboardForMe({ me }: { readonly me: MeResponse }) {
  const dashboard = useStaffDashboard();
  const { canOpen } = useTeamRequestPermissions();
  const requests = useTeamRequestCounts(undefined, { enabled: canOpen }).data?.forYou ?? 0;
  const areas: ReadonlySet<StaffAreaKey> = new Set(staffAreasFor(me).map((area) => area.key));
  const day = { dashboard, areas, requests };
  if (!areas.has("chat")) return <DashboardBody {...day} chats={null} />;
  return <WithChats>{(chats) => <DashboardBody {...day} chats={chats} />}</WithChats>;
}

/** Who is looking decides the page, so it waits for `/me`; without it, the way back in or out. */
function DashboardForWhoever() {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.data) {
    const Home = hasTeamLook(me.data) ? TeamHome : DashboardForMe;
    return (
      <HomeWithoutSignal>
        <Home me={me.data} />
      </HomeWithoutSignal>
    );
  }
  if (me.isPending) return <DashboardLoading />;
  return (
    <QueryErrorState
      error={me.error}
      onRetry={() => void me.refetch()}
      onSignIn={goToSignIn}
      signIn={DAY_SIGN_IN}
      errorFooter={<SignOutButton className="md:self-center" />}
    />
  );
}

/** The way to a new lead, for the roles that create them: words at a desk, a round plus on a phone. */
function NewLeadButton({ onPress }: { readonly onPress: () => void }) {
  const isWide = useLayoutAt("md");
  if (!useStaffAccess().holds(CREATE_LEAD)) return null;
  if (!isWide) {
    return (
      <Button
        variant="night"
        size="sm"
        icon="plus"
        accessibilityLabel="New lead"
        onPress={onPress}
        testID="dashboard-new-lead"
      />
    );
  }
  return (
    <Button variant="night" icon="plus" onPress={onPress} testID="dashboard-new-lead">
      New lead
    </Button>
  );
}

/**
 * TW-01, the team's home (ADashboard, D-233), where staff land after sign-in: a greeting and the day on the photograph,
 * then the one thing that needs someone now on ivory beside what is the person's own to do today and the
 * clients waiting for a reply in chat, and with them the lists the role looks after (new leads, old hotel
 * rates, subscriptions about to end), each opening filtered to what it counts. A role with none of these says what comes next.
 * Whoever has the team's new look has `TeamHome` under the greeting instead. A new colleague's welcome stands over it
 * all until they put it away (D-476).
 *
 *   <DashboardScreen tabBar={<AppTabBar />} />
 */
export function DashboardScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const me = useMe();
  const now = new Date();
  const yours = useYoursToday(me.data !== undefined && hasStaffArea(me.data, "tasks"));
  const { welcome, putAway } = useWelcome(me.data);
  const [isAdding, setAdding] = useState(false);
  return (
    <Screen width="bands" edges="bleed" tabBar={tabBar}>
      <HomeHero
        title={greeting(now, me.data?.principal.name ?? "")}
        line={[`${today(now)}.`, yours].filter(Boolean).join(" ")}
        action={<NewLeadButton onPress={() => setAdding(true)} />}
      >
        {me.data ? <NextFunction me={me.data} now={now} /> : null}
      </HomeHero>
      <Band columnClassName="gap-6 py-6 lg:gap-9 lg:pb-14 lg:pt-9">
        {/* One card at a time: what AMPM can tell a new colleague waits until they know where they are. */}
        {welcome ? <WelcomeCard welcome={welcome} onDone={putAway} /> : <PushOfferCard />}
        <DashboardForWhoever />
      </Band>
      <NewLeadSheet open={isAdding} onClose={() => setAdding(false)} />
    </Screen>
  );
}

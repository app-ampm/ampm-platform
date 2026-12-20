import type { ReactNode } from "react";

import {
  useChatConsole,
  useConversations,
  useMe,
  useStaffDashboard,
  type CursorListResult,
} from "@ampm/api-client";
import type { ConversationView, MeResponse } from "@ampm/core";
import {
  Columns,
  EmptyState,
  Grid,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { useGoToSignIn } from "@/navigation/sign-in";
import { staffAreasFor, type StaffAreaKey } from "@/navigation/staff-areas";

import { DashboardStatCards } from "./dashboard-stat-cards";
import {
  attentionCard,
  chatSummary,
  dashboardCards,
  dayEyebrow,
  greeting,
  type ChatSummary,
} from "./dashboard.format";
import { HotelDatabasePanel } from "./hotel-database-panel";
import { OpenConversationsPanel } from "./open-conversations-panel";

type Areas = ReadonlySet<StaffAreaKey>;

const SIGN_IN = {
  title: "Sign in to see your day",
  description: "Your session has ended. Sign in again to continue.",
} as const;

function DashboardLoading() {
  return (
    <Grid columns={{ base: 2, md: 2, lg: 4 }} testID="dashboard-loading">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </Grid>
  );
}

/** The open conversations, once they have loaded; null while they load or when they cannot. */
function summaryOf(
  conversations: CursorListResult<ConversationView>,
  alertMinutes: number,
): ChatSummary | null {
  if (conversations.isPending || conversations.isError) return null;
  return chatSummary(conversations.items, conversations.hasMore, alertMinutes, new Date());
}

/** Reads the console's open conversations, for a role whose areas include live chat. */
function WithChats({ children }: { readonly children: (chats: ChatSummary | null) => ReactNode }) {
  const conversations = useConversations({ status: "open" });
  const alertMinutes = useChatConsole().data?.unassignedAlertMinutes ?? 15;
  return children(summaryOf(conversations, alertMinutes));
}

/** TW-01's empty state: a role with no list to count yet (a new team member, before any wedding). */
function NothingYet() {
  return (
    <EmptyState
      icon="inbox"
      title="Nothing here yet"
      description="A Project Manager adds you to the weddings you work on. Your work shows here once they do."
      testID="dashboard-empty"
    />
  );
}

function DashboardBody({
  areas,
  chats,
}: {
  readonly areas: Areas;
  readonly chats: ChatSummary | null;
}) {
  const dashboard = useStaffDashboard();
  const goToSignIn = useGoToSignIn();
  if (dashboard.isPending) return <DashboardLoading />;
  if (dashboard.isError)
    return (
      <QueryErrorState
        error={dashboard.error}
        onRetry={() => void dashboard.refetch()}
        onSignIn={goToSignIn}
        signIn={SIGN_IN}
      />
    );
  const data = dashboard.data;
  const cards = dashboardCards(data, chats, {
    leads: areas.has("leads"),
    enquiries: areas.has("enquiries"),
    finance: areas.has("finance"),
  });
  const hotels = areas.has("hotels") ? data.hotels : null;
  if (cards.length === 0 && !hotels && !areas.has("chat")) return <NothingYet />;
  return (
    <Stack gap={4.5}>
      {cards.length > 0 ? (
        <DashboardStatCards cards={cards} attention={attentionCard(data, chats)} />
      ) : null}
      <Columns ratios={[1, 1]}>
        {chats ? <OpenConversationsPanel chats={chats} /> : null}
        {hotels ? <HotelDatabasePanel hotels={hotels} /> : null}
      </Columns>
    </Stack>
  );
}

function DashboardForMe({ me }: { readonly me: MeResponse }) {
  const areas: Areas = new Set(staffAreasFor(me).map((area) => area.key));
  if (!areas.has("chat")) return <DashboardBody areas={areas} chats={null} />;
  return <WithChats>{(chats) => <DashboardBody areas={areas} chats={chats} />}</WithChats>;
}

/**
 * TW-01, the staff dashboard (T1, D-233), where staff land after sign-in: the day and a greeting, then a
 * stat card for each list the role may read (new leads, enquiries waiting on AMPM, unanswered chats,
 * expiring subscriptions), each opening its list filtered to what it counts; then the open
 * conversations and the hotel database's stale rates. A role with none of these says what comes next.
 *
 *   <DashboardScreen tabBar={<AppTabBar />} />
 */
export function DashboardScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const me = useMe();
  const now = new Date();
  const header = (
    <ScreenHeader eyebrow={dayEyebrow(now)} title={greeting(now, me.data?.principal.name ?? "")} />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <PushOfferCard />
      {me.data ? <DashboardForMe me={me.data} /> : <DashboardLoading />}
    </Screen>
  );
}

import type { ReactNode } from "react";

import type { UseQueryResult } from "@tanstack/react-query";

import type { StaffDashboard } from "@ampm/core";
import { Columns, EmptyState, Grid, QueryErrorState, Skeleton, Stack, useLayoutAt } from "@ampm/ui";

import { ArchLinkCard } from "@/components/arch-link-card";
import { CalendarDoor } from "@/features/calendar/calendar-door";
import { YoursToday } from "@/features/tasks/yours-today";
import { LateWeddingsPanel } from "@/features/wedding-late/late-weddings-panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import type { StaffAreaKey } from "@/navigation/staff-area-list";

import { AttentionCard } from "./attention-card";
import {
  attentionCard,
  dashboardCards,
  type ChatSummary,
  type DashboardCard,
} from "./dashboard.format";
import { WaitingChats } from "./waiting-chats";

/** The sign-in prompt, whether `/me` or the day itself finds the session gone. */
export const DAY_SIGN_IN = {
  title: "Sign in to see your day",
  description: "Your session has ended. Sign in again to continue.",
} as const;

/** Placeholders in the shape of the page: two cards, then the way into each list. */
export function DashboardLoading() {
  return (
    <Stack gap={4.5} testID="dashboard-loading">
      <Columns ratios={[1.7, 1]}>
        <Skeleton className="h-56 w-full rounded-xl md:rounded-3xl" />
        <Skeleton className="h-56 w-full rounded-xl md:rounded-3xl" />
      </Columns>
      <Grid columns={{ base: 1, md: 2, lg: 3 }} gap={3.5}>
        <Skeleton className="h-20 w-full rounded-xl md:rounded-bar" />
        <Skeleton className="h-20 w-full rounded-xl md:rounded-bar" />
        <Skeleton className="h-20 w-full rounded-xl md:rounded-bar" />
      </Grid>
    </Stack>
  );
}

/** TW-01's empty state: a role with no list to count yet (a new team member, before any wedding). */
function NothingYet() {
  return (
    <EmptyState
      title="Nothing here yet"
      description="A Project Manager adds you to the weddings you work on. Your work shows here once they do."
      testID="dashboard-empty"
    />
  );
}

/** The other lists the person looks after, each a way in (Admin-Home's row of arches). */
function OtherLists({
  cards,
  isNarrow = false,
}: {
  readonly cards: readonly DashboardCard[];
  /** In a column of the page rather than across it: two side by side at most. */
  readonly isNarrow?: boolean;
}) {
  if (cards.length === 0) return null;
  // Four sit two and two rather than three and one.
  const lg = isNarrow || cards.length === 4 ? 2 : 3;
  return (
    <Grid columns={{ base: 1, md: 2, lg }} gap={3.5} testID="dashboard-cards">
      {cards.map(({ key, scene, title, detail, href }) => (
        <ArchLinkCard
          key={key}
          scene={scene}
          title={title}
          detail={detail}
          href={href}
          testID={`dashboard-card-${key}`}
        />
      ))}
    </Grid>
  );
}

export interface DashboardBodyProps {
  readonly dashboard: UseQueryResult<StaffDashboard>;
  readonly areas: ReadonlySet<StaffAreaKey>;
  /** Null for a role without the chat console, and until its conversations load. */
  readonly chats: ChatSummary | null;
}

interface DayWithTasksProps {
  /** The one thing that needs someone now. */
  readonly needed: ReactNode;
  /** The clients waiting for a reply. */
  readonly waiting: ReactNode;
  /** What is late on their weddings; null for a role with none. */
  readonly late: ReactNode;
  readonly others: readonly DashboardCard[];
}

/**
 * The page once the person has tasks: at a desk what is late and what they look after at the left, and what is
 * theirs to do and to answer at the right; on a phone their tasks come first.
 */
function DayWithTasks({ needed, waiting, late, others }: DayWithTasksProps) {
  const isWide = useLayoutAt("lg");
  if (!isWide || (!needed && others.length === 0)) {
    return (
      <Stack gap={4.5}>
        {needed}
        <YoursToday />
        <CalendarDoor />
        {late}
        {waiting}
        <OtherLists cards={others} />
      </Stack>
    );
  }
  // Someone with no other list has the clients who wait where the lists would be.
  const isShort = others.length === 0;
  return (
    <Columns ratios={[1.7, 1]} align="start">
      <Stack gap={4.5}>
        {needed}
        {late}
        {isShort ? waiting : <OtherLists cards={others} isNarrow />}
      </Stack>
      <Stack gap={4.5}>
        <YoursToday />
        {isShort ? null : waiting}
      </Stack>
    </Columns>
  );
}

function DashboardLoaded({
  data,
  areas,
  chats,
}: Omit<DashboardBodyProps, "dashboard"> & { readonly data: StaffDashboard }) {
  const cards = dashboardCards(data, chats, {
    leads: areas.has("leads"),
    enquiries: areas.has("enquiries"),
    finance: areas.has("finance"),
    hotels: areas.has("hotels"),
  });
  const hasTasks = areas.has("tasks");
  if (cards.length === 0 && !areas.has("chat") && !hasTasks) return <NothingYet />;
  const attention = attentionCard(data, chats);
  const answers = areas.has("chat") || areas.has("enquiries");
  const first = cards.find(({ key }) => key === attention);
  // The chats have a card of their own, so they never also show among the lists.
  const others = cards.filter(({ key }) => key !== attention && key !== "chat");
  const waiting = chats ? <WaitingChats chats={chats} /> : null;
  const needed = answers ? <AttentionCard card={first} /> : null;
  const late = areas.has("weddings") ? <LateWeddingsPanel /> : null;
  if (hasTasks) {
    return <DayWithTasks needed={needed} waiting={waiting} late={late} others={others} />;
  }
  return (
    <Stack gap={4.5}>
      <Columns ratios={[1.7, 1]}>
        {needed}
        {waiting}
      </Columns>
      {late}
      <OtherLists cards={others} />
    </Stack>
  );
}

/** What the day holds: its loading and error states, then the cards the person's areas show. */
export function DashboardBody({ dashboard, areas, chats }: DashboardBodyProps) {
  const goToSignIn = useGoToSignIn();
  if (dashboard.isPending) return <DashboardLoading />;
  if (dashboard.isError) {
    return (
      <QueryErrorState
        error={dashboard.error}
        onRetry={() => void dashboard.refetch()}
        onSignIn={goToSignIn}
        signIn={DAY_SIGN_IN}
      />
    );
  }
  return <DashboardLoaded data={dashboard.data} areas={areas} chats={chats} />;
}

import type { ReactNode } from "react";

import { useGuestHeadcount, useMe } from "@ampm/api-client";
import type { FunctionHeadcount, GuestHeadcount } from "@ampm/core";
import { EmptyState, Grid, QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { GivenNumbersPanel } from "@/features/given-numbers/given-numbers-panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { FunctionHeadcountCard } from "./function-headcount-card";
import { GuestWeddingPick } from "./guest-wedding-pick";
import { GUESTS_OFF, NOT_THEIR_GUESTS } from "./guests.format";
import { HeadcountNeedsPanel } from "./headcount-needs-panel";
import { repliesWords } from "./headcount.format";
import { useGuestPermissions } from "./use-guest-permissions";
import { useGuestWeddings, type GuestWeddings } from "./use-guest-weddings";
import { useShownWedding } from "./use-shown-wedding";

interface HeaderProps {
  readonly weddings: GuestWeddings;
  readonly projectId: string | undefined;
  readonly headcount: GuestHeadcount | undefined;
  readonly onWedding: (projectId: string | null) => void;
}

function HeadcountHeader({ weddings, projectId, headcount, onWedding }: HeaderProps) {
  const { isWide } = useWindowClass();
  const name = weddings.items.length === 1 ? weddings.items[0]?.name : undefined;
  const words = headcount ? repliesWords(headcount) : undefined;
  return (
    <Stack gap={4.5}>
      <ScreenHeader
        title="Headcount"
        subtitle={[name, words].filter(Boolean).join(". ") || undefined}
      />
      <GuestWeddingPick
        weddings={weddings}
        value={projectId ?? null}
        onChange={onWedding}
        isOneOnly
        className={isWide ? "w-72" : "w-full"}
      />
    </Stack>
  );
}

interface FunctionsProps {
  readonly projectId: string;
  readonly functions: readonly FunctionHeadcount[];
}

/** A card for each function, what the hotel was told of each, then what those who come need, for the few who may read it. */
function Functions({ projectId, functions }: FunctionsProps) {
  const { needs } = useGuestPermissions();
  if (functions.length === 0) {
    return (
      <EmptyState
        icon="calendar"
        title="No functions yet"
        description="Once the wedding has its functions and guests are asked to them, how many come shows here."
        testID="headcount-none"
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <Grid columns={{ base: 1, md: 2, lg: 4 }}>
        {functions.map((fn) => (
          <FunctionHeadcountCard key={fn.id} projectId={projectId} fn={fn} />
        ))}
      </Grid>
      <GivenNumbersPanel key={projectId} projectId={projectId} />
      {needs.canRead ? <HeadcountNeedsPanel projectId={projectId} functions={functions} /> : null}
    </Stack>
  );
}

function HeadcountLoading() {
  return (
    <Grid columns={{ base: 1, md: 2, lg: 4 }} testID="headcount-loading">
      {["one", "two", "three", "four"].map((key) => (
        <Skeleton key={key} className="h-80 w-full rounded-3xl" />
      ))}
    </Grid>
  );
}

function NoWedding() {
  return (
    <EmptyState
      icon="heart"
      title="No wedding yet"
      description="The headcount shows here once you are on a wedding’s team."
      testID="headcount-no-wedding"
    />
  );
}

interface BodyProps {
  /** Null while there is no wedding to count, undefined until the weddings are read. */
  readonly projectId: string | null | undefined;
  readonly headcount: ReturnType<typeof useGuestHeadcount>;
}

/** What the page has under its header: the numbers, or why there are none. */
function HeadcountBody({ projectId, headcount }: BodyProps) {
  const { isOff, replies } = useGuestPermissions();
  const isMeKnown = useMe().data !== undefined;
  const goToSignIn = useGoToSignIn();
  if (isMeKnown && !replies.canRead) {
    return <EmptyState {...(isOff ? GUESTS_OFF : NOT_THEIR_GUESTS)} testID="guests-off" />;
  }
  if (projectId === null) return <NoWedding />;
  if (headcount.data && projectId) {
    return <Functions projectId={projectId} functions={headcount.data.functions} />;
  }
  if (!headcount.isError) return <HeadcountLoading />;
  return (
    <QueryErrorState
      error={headcount.error}
      onRetry={() => void headcount.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: "Sign in to view the headcount" }}
    />
  );
}

export interface HeadcountScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-52, how many come to each function of a wedding (Admin-Attendance, D-359): the numbers to cook and lay places for,
 * and what those who come need. Every number is counted from the answers as the page opens.
 *
 *   <HeadcountScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function HeadcountScreen({ weddingId, tabBar }: HeadcountScreenProps) {
  const { replies } = useGuestPermissions();
  const weddings = useGuestWeddings();
  const { projectId, choose } = useShownWedding(weddings, weddingId);
  const headcount = useGuestHeadcount(projectId ?? "", {
    enabled: Boolean(projectId) && replies.canRead,
  });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <HeadcountHeader
          weddings={weddings}
          projectId={projectId ?? undefined}
          headcount={headcount.data}
          onWedding={choose}
        />
      }
    >
      <HeadcountBody projectId={projectId} headcount={headcount} />
    </Screen>
  );
}

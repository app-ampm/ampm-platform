import type { MeResponse } from "@ampm/core";
import {
  Columns,
  EmptyState,
  QueryErrorState,
  SectionError,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { KINDS } from "@/features/inbox/inbox.format";
import { useMinute } from "@/features/inbox/use-minute";
import { YoursToday } from "@/features/tasks/yours-today";
import { LateWeddingsPanel } from "@/features/wedding-late/late-weddings-panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { placeHref, staffPlacesFor } from "@/navigation/staff-places";

import { DAY_SIGN_IN } from "./dashboard-body";
import { DaysAhead } from "./days-ahead";
import { EveryoneAnswered } from "./everyone-answered";
import { FirstThings } from "./first-things";
import { HomeFigures } from "./home-figures";
import { MoneyDue } from "./money-due";
import { nextToAnswer } from "./team-home.format";
import { useTeamHome, type TeamHome as Home } from "./use-team-home";
import { WaitingPeople } from "./waiting-people";
import { WeddingsToday } from "./weddings-today";

/** The page's columns at a desk: what is coming, and what is the person's own. */
const RATIOS = [1.6, 1];

/** Placeholders in the shape of the page: who comes first, the figures, and the parts below. */
function HomeLoading() {
  return (
    <Stack gap={5} testID="home-loading">
      <Skeleton className="h-48 w-full rounded-xl md:rounded-2xl" />
      <Skeleton className="h-24 w-full rounded" />
      <BelowLoading />
    </Stack>
  );
}

function BelowLoading() {
  return (
    <Columns ratios={RATIOS} testID="home-below-loading">
      <Skeleton className="h-64 w-full rounded-xl md:rounded-3xl" />
      <Skeleton className="h-64 w-full rounded-xl md:rounded-3xl" />
    </Columns>
  );
}

/** Someone with no list, no inbox and no tasks: a new colleague before anyone has given them a role. */
function NothingYet({ hasRole }: { readonly hasRole: boolean }) {
  return (
    <EmptyState
      title="Nothing here yet"
      description={
        hasRole
          ? "Nothing in your role shows here. Your pages are in the menu."
          : "A Super Admin gives you your role. Your work shows here once they do."
      }
      testID="home-empty"
    />
  );
}

/** What of the figures could not be read; the rest of the page goes on without it. */
function Missing({ home: { inbox, tasksError, retryTasks } }: { readonly home: Home }) {
  return (
    <>
      {inbox.failed.map((failed) => (
        <SectionError
          key={failed.kind}
          title={`The ${KINDS[failed.kind].many} are missing here`}
          error={failed.error}
          onRetry={failed.retry}
        />
      ))}
      {tasksError ? (
        <SectionError
          title="The count of tasks is missing here"
          error={tasksError}
          onRetry={retryTasks}
        />
      ) : null}
    </>
  );
}

/**
 * The top of the page. Whoever works on their own weddings has their tasks there, before who waits; anyone else has
 * what comes first across the page. When nobody is waiting it says so, unless something could not be read.
 */
function Opening({ home }: { readonly home: Home }) {
  const { first, inbox, isOnWeddings, hasTasks } = home;
  if (isOnWeddings && hasTasks) {
    if (first.length === 0) return <YoursToday />;
    return (
      <Columns ratios={RATIOS}>
        <YoursToday className="grow" />
        <FirstThings things={first} isNarrow />
      </Columns>
    );
  }
  if (first.length > 0) return <FirstThings things={first} />;
  // Someone may wait whom this reader can't answer: they are under the figures then.
  const isQuiet = inbox.items.length === 0 && inbox.failed.length === 0;
  return inbox.kinds.length > 0 && isQuiet ? <EveryoneAnswered /> : null;
}

interface BelowProps {
  readonly home: Home;
  readonly me: MeResponse;
  readonly now: Date;
}

/** The parts under the figures that hold something, each null when it does not. */
function partsBelow({ home, me, now }: BelowProps) {
  const { ahead, hasLate, money, hasTasks, isOnWeddings, inbox } = home;
  const next = nextToAnswer(inbox.items);
  const others = inbox.items.filter((item) => item !== next);
  const place = staffPlacesFor(me).find(({ key }) => key === "inbox");
  const inboxHref = place ? placeHref(place) : "/chat";
  return {
    ahead: ahead.isThere ? <DaysAhead key="ahead" part={ahead} now={now} /> : null,
    late: hasLate ? <LateWeddingsPanel key="late" /> : null,
    money: money.isThere ? <MoneyDue key="money" part={money} /> : null,
    // Whoever works on their own weddings has had them at the top.
    yours: hasTasks && !isOnWeddings ? <YoursToday key="yours" /> : null,
    waiting:
      others.length > 0 ? (
        <WaitingPeople
          key="waiting"
          title={next ? "Also waiting for a reply" : "Waiting for a reply"}
          items={others}
          inboxHref={inboxHref}
          now={now}
        />
      ) : null,
  };
}

/**
 * The parts under the figures. At a desk, what is coming beside what is the person's own, or one of the two across
 * the page; on a narrow window one under another, whoever waits and what is theirs before the money.
 */
function Below({ home, me, now }: BelowProps) {
  const isWide = useLayoutAt("lg");
  if (home.isBelowPending) return <BelowLoading />;
  const { ahead, late, money, yours, waiting } = partsBelow({ home, me, now });
  if (!isWide) {
    const inOrder = home.isOnWeddings
      ? [ahead, late, waiting, money]
      : [yours, waiting, ahead, late, money];
    return inOrder.some(Boolean) ? <Stack gap={4.5}>{inOrder}</Stack> : null;
  }
  const isMain = ahead !== null || late !== null || money !== null;
  const isSide = yours !== null || waiting !== null;
  if (!isMain && !isSide) return null;
  return (
    <Columns ratios={isMain ? RATIOS : [1]} align="start">
      {isMain ? <Stack gap={4.5}>{[ahead, late, money]}</Stack> : null}
      {isSide ? <Stack gap={4.5}>{[yours, waiting]}</Stack> : null}
    </Columns>
  );
}

/** The chats alone need no figure: the top of the page has told of them already. */
const needsFigures = ({ figures }: Home): boolean =>
  figures.length > 1 || figures[0]?.key !== "chat";

/**
 * TW-01 in the team's new look: the home of one person's role. What comes first, how their lists stand, and what is
 * coming, with nothing on it that holds nothing (docs/planning/team-dashboard-plan.md §2, step 8).
 *
 *   <TeamHome me={me} />
 */
export function TeamHome({ me }: { readonly me: MeResponse }) {
  const now = useMinute();
  const home = useTeamHome(me, now);
  const goToSignIn = useGoToSignIn();
  if (home.isPending) return <HomeLoading />;
  if (home.error) {
    return (
      <QueryErrorState
        error={home.error}
        onRetry={home.retryDay}
        onSignIn={goToSignIn}
        signIn={DAY_SIGN_IN}
      />
    );
  }
  if (home.isNobodys) return <NothingYet hasRole={me.roles.length > 0} />;
  return (
    <Stack gap={5} testID="team-home">
      <Missing home={home} />
      <WeddingsToday part={home.today} now={now} />
      <Opening home={home} />
      {needsFigures(home) ? <HomeFigures figures={home.figures} /> : null}
      <Below home={home} me={me} now={now} />
    </Stack>
  );
}

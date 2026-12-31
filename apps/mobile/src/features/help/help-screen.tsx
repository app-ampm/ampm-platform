import type { ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { Grid, QueryErrorState, Screen, ScreenHeader, Skeleton, Stack, Text } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { hasAdminConsole } from "@/navigation/staff-areas";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { FirstTaskCard } from "./first-task-card";
import { firstTasksFor, helpPlacesFor, missingAreas } from "./help.format";
import { HelpPlaces } from "./help-places";

/** One thing to start with for each of their roles. */
function StartHere({ me }: { readonly me: MeResponse }) {
  const link = usePageLink();
  const tasks = firstTasksFor(me);
  if (tasks.length === 0) return null;
  return (
    <Panel title="Start here" testID="help-start">
      <Grid columns={{ base: 1, lg: tasks.length > 1 ? 2 : 1 }} gap={3}>
        {tasks.map((task) => (
          <FirstTaskCard key={task.href} task={task} link={link(task.href)} />
        ))}
      </Grid>
    </Panel>
  );
}

/** What isn't theirs, and who can change that. Someone who gives the roles out has all of it. */
function NotYours({ me }: { readonly me: MeResponse }) {
  if (hasAdminConsole(me)) return null;
  const ask =
    "If something you need isn’t here, ask a Super Admin: they say what each role can open.";
  return <Text tone="muted">{[missingAreas(me), ask].filter(Boolean).join(" ")}</Text>;
}

function HelpBody() {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.isPending) {
    return (
      <Stack gap={5} testID="help-loading">
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </Stack>
    );
  }
  if (!me.data) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see your pages" }}
      />
    );
  }
  return (
    <Stack gap={5}>
      <StartHere me={me.data} />
      <HelpPlaces places={helpPlacesFor(me.data)} />
      <NotYours me={me.data} />
    </Stack>
  );
}

/**
 * The team's Help (D-476), at `/help`, under Settings and in the phone's Menu: one thing to start with, then every page
 * the person can open with a line on what it is for, by the places of their menu. It is where the welcome of a new
 * colleague is found again.
 *
 *   <HelpScreen tabBar={<AppTabBar />} />
 */
export function HelpScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const { isWide, isRailExpanded } = useWindowClass();
  const back = useBackTo("/account");
  const isListed = useIsListed(isRailExpanded);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <Stack gap={3}>
          {isWide && !isListed ? <BackLink label="Your account" onPress={back} /> : null}
          <ScreenHeader
            title="Help"
            subtitle="Every page you have, and what it is for"
            onBack={isWide ? undefined : back}
          />
        </Stack>
      }
    >
      <HelpBody />
    </Screen>
  );
}

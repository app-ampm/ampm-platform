import type { ReactNode } from "react";

import { useGuestHeadcount } from "@ampm/api-client";
import type { FunctionHeadcount } from "@ampm/core";
import { EmptyState, Grid, Screen, Skeleton, Stack } from "@ampm/ui";

import { GivenNumbersPanel } from "@/features/given-numbers/given-numbers-panel";

import { FunctionHeadcountCard } from "./function-headcount-card";
import { GuestPartGate } from "./guest-part-gate";
import { GuestPartHeader } from "./guest-part-header";
import { NOT_THEIR_GUESTS } from "./guests.format";
import { HeadcountNeedsPanel } from "./headcount-needs-panel";
import { repliesWords } from "./headcount.format";
import { useGuestPermissions } from "./use-guest-permissions";
import { useGuestWeddings } from "./use-guest-weddings";
import { useShownWedding } from "./use-shown-wedding";

/** Four in a row, as on the board; two where the menu leaves less room than a function's name and its photograph need. */
const CARDS = { columns: { base: 1, md: 2, lg: 4 }, narrowest: 244 } as const;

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
      <Grid {...CARDS}>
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
    <Grid {...CARDS} testID="headcount-loading">
      {["one", "two", "three", "four"].map((key) => (
        <Skeleton key={key} className="h-80 w-full rounded-3xl" />
      ))}
    </Grid>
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
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
  const headcount = useGuestHeadcount(projectId ?? "", {
    enabled: Boolean(projectId) && replies.canRead,
  });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title="Headcount"
          {...{ weddings, projectId }}
          standing={headcount.data && repliesWords(headcount.data)}
          onWedding={choose}
        />
      }
    >
      <GuestPartGate
        query={headcount}
        {...{ projectId, unread }}
        canOpen={replies.canRead}
        notTheirs={NOT_THEIR_GUESTS}
        shows="The headcount shows here"
        signIn="Sign in to view the headcount"
        loading={<HeadcountLoading />}
        testID="headcount"
      >
        {({ functions }, id) => <Functions projectId={id} functions={functions} />}
      </GuestPartGate>
    </Screen>
  );
}

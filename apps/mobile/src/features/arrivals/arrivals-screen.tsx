import type { ReactNode } from "react";

import { Screen, Skeleton, Stack } from "@ampm/ui";

import { GuestPartGate } from "@/features/guests/guest-part-gate";
import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";
import { useTravelPermissions } from "@/features/travel/use-travel-permissions";

import { ArrivalsBody } from "./arrivals-body";
import { arrivalsStanding } from "./arrivals.format";
import { useArrivalsPage } from "./use-arrivals-page";

const NOT_THEIRS = {
  icon: "lock",
  title: "Arrivals aren’t part of your role",
  description: "The RSVP team and Hospitality meet the guests.",
} as const;

function ArrivalsLoading() {
  return (
    <Stack gap={4.5} testID="arrivals-loading">
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="h-80 w-full rounded-3xl" />
    </Stack>
  );
}

export interface ArrivalsScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-56, the day a wedding's guests come (board Team-Arrivals, D-390): who is here, who is due and who is late, by time and by
 * the car that meets them, with one press to say that a household is here.
 *
 *   <ArrivalsScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function ArrivalsScreen({ weddingId, tabBar }: ArrivalsScreenProps) {
  const { canOpen } = useTravelPermissions(undefined);
  const weddings = useGuestWeddings({ enabled: canOpen });
  const { projectId, choose } = useShownWedding(weddings, weddingId);
  const page = useArrivalsPage(
    projectId,
    weddings.items.find(({ id }) => id === projectId),
  );
  const { travel } = page;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title="Arrivals"
          {...{ weddings, projectId }}
          standing={travel.data && arrivalsStanding(travel.data)}
          onWedding={choose}
        />
      }
    >
      <GuestPartGate
        query={travel}
        {...{ projectId, canOpen }}
        notTheirs={NOT_THEIRS}
        shows="The guests show here as they arrive"
        signIn="Sign in to view the arrivals"
        loading={<ArrivalsLoading />}
        testID="arrivals"
      >
        {(read, id) => <ArrivalsBody key={id} page={page} travel={read} />}
      </GuestPartGate>
    </Screen>
  );
}

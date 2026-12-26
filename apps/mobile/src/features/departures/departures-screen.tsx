import type { ReactNode } from "react";

import { Screen, Skeleton, Stack } from "@ampm/ui";

import { GuestPartGate } from "@/features/guests/guest-part-gate";
import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";

import { DeparturesBody } from "./departures-body";
import { departuresStanding } from "./departures.format";
import { useDeparturePermissions } from "./use-departure-permissions";
import { useDeparturesPage } from "./use-departures-page";

const NOT_THEIRS = {
  icon: "lock",
  title: "Departures aren’t part of your role",
  description: "Hospitality and the RSVP team see the guests off.",
} as const;

function DeparturesLoading() {
  return (
    <Stack gap={4.5} testID="departures-loading">
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="h-80 w-full rounded-3xl" />
    </Stack>
  );
}

export interface DeparturesScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-55, the days a wedding's guests go home (D-424): who has left and who is still here, by day, with one press to say that
 * a household has gone.
 *
 *   <DeparturesScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function DeparturesScreen({ weddingId, tabBar }: DeparturesScreenProps) {
  const { canOpen } = useDeparturePermissions(undefined);
  const weddings = useGuestWeddings({ enabled: canOpen });
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
  const page = useDeparturesPage(
    projectId,
    weddings.items.find(({ id }) => id === projectId),
  );
  const { departures } = page;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title="Departures"
          {...{ weddings, projectId }}
          standing={departures.data && departuresStanding(departures.data)}
          onWedding={choose}
        />
      }
    >
      <GuestPartGate
        query={departures}
        {...{ projectId, canOpen, unread }}
        notTheirs={NOT_THEIRS}
        shows="The guests show here on the day they go home"
        signIn="Sign in to view the departures"
        loading={<DeparturesLoading />}
        testID="departures"
      >
        {(read, id) => <DeparturesBody key={id} page={page} departures={read} />}
      </GuestPartGate>
    </Screen>
  );
}

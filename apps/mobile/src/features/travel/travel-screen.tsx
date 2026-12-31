import type { ReactNode } from "react";

import { Screen, Skeleton } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { GuestPartGate } from "@/features/guests/guest-part-gate";
import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";

import { TravelActions } from "./travel-actions";
import { TravelBody } from "./travel-body";
import { travelStanding } from "./travel.format";
import { useTravelPage } from "./use-travel-page";
import { useTravelPermissions } from "./use-travel-permissions";

const NOT_THEIRS = {
  icon: "lock",
  title: "Travel isn’t part of your role",
  description: "The RSVP team and Hospitality write down how the guests come.",
} as const;

function TravelLoading() {
  return (
    <PageColumns
      look="close"
      ratio={2.2}
      testID="travel-loading"
      main={<Skeleton className="h-80 w-full rounded-md" />}
      side={<Skeleton className="h-80 w-full rounded-md" />}
    />
  );
}

export interface TravelScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-56, how a wedding's guests come and go home (ATravel, D-386, D-389): each day's flights, trains and drives with who
 * is on them and which car meets them, the cars' day, and the homes that have not said yet.
 *
 *   <TravelScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function TravelScreen({ weddingId, tabBar }: TravelScreenProps) {
  const { canOpen } = useTravelPermissions(undefined);
  const weddings = useGuestWeddings({ enabled: canOpen });
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
  const page = useTravelPage(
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
          title="Arrivals and cars"
          {...{ weddings, projectId }}
          standing={travel.data && travelStanding(travel.data)}
          onWedding={choose}
          actions={<TravelActions {...page} />}
        />
      }
    >
      <GuestPartGate
        query={travel}
        {...{ projectId, canOpen, unread }}
        notTheirs={NOT_THEIRS}
        shows="The guests’ travel shows here"
        signIn="Sign in to view the travel"
        loading={<TravelLoading />}
        testID="travel"
      >
        {(read, id) => <TravelBody key={id} page={page} travel={read} />}
      </GuestPartGate>
    </Screen>
  );
}

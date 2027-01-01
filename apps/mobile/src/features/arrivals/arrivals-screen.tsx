import type { ReactNode } from "react";

import { Button, Screen, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { findGuestHref } from "@/features/find-guest/find-guest.format";
import { GuestPartGate } from "@/features/guests/guest-part-gate";
import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";
import { useTravelPermissions } from "@/features/travel/use-travel-permissions";
import { usePageLink } from "@/navigation/use-page-link";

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
    <Stack gap={5} testID="arrivals-loading">
      <Skeleton className="h-24 w-full rounded-md" />
      <PageColumns
        look="close"
        ratio={2}
        main={<Skeleton className="h-80 w-full rounded-md" />}
        side={<Skeleton className="h-80 w-full rounded-md" />}
      />
    </Stack>
  );
}

/** To anybody of the wedding, whether they come today or not. */
function FindGuest({ projectId }: { readonly projectId: string }) {
  const link = usePageLink();
  return (
    <Button variant="secondary" {...link(findGuestHref(projectId))} testID="arrivals-find">
      Find a guest
    </Button>
  );
}

export interface ArrivalsScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-56, the day a wedding's guests come (ATravel, ACheckIn, D-390): who is here, who is due and who is late, by time and by
 * the car that meets them, with one press to say that a household is here.
 *
 *   <ArrivalsScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function ArrivalsScreen({ weddingId, tabBar }: ArrivalsScreenProps) {
  const { canOpen } = useTravelPermissions(undefined);
  const weddings = useGuestWeddings({ enabled: canOpen });
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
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
          actions={travel.data && projectId ? <FindGuest projectId={projectId} /> : undefined}
        />
      }
    >
      <GuestPartGate
        query={travel}
        {...{ projectId, canOpen, unread }}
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

import type { ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { Button, EmptyState, QueryErrorState, Screen, ScreenHeader } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { canBrowseHotels, isDiscoveryActive } from "../portal/portal.format";
import { HotelCardsLoading } from "./hotel-cards-loading";
import { HotelSearchPage } from "./hotel-search-page";
import { DISCOVERY_SIGN_IN } from "./hotels.format";
import type { HotelSearchStart } from "./use-hotel-search";
import { usePlanNeeded } from "./use-plan-needed";
import { WeddingHotelsPage } from "./wedding-hotels-page";

export interface HotelsScreenProps {
  /** The app's tab bar; the route supplies it and the screen only gives it room. */
  readonly tabBar?: ReactNode;
  /** Where the search starts: the place and the guests the page before it passed on. */
  readonly start?: HotelSearchStart | undefined;
}

interface HotelsFrameProps {
  readonly tabBar: ReactNode;
  readonly trailing?: ReactNode;
  readonly children: ReactNode;
}

/** The page while there is no search on it: loading, refused, closed. */
function HotelsFrame({ tabBar, trailing, children }: HotelsFrameProps) {
  return (
    <Screen
      tabBar={tabBar}
      width="split"
      header={<ScreenHeader size="display" title="Hotels" trailing={trailing} />}
    >
      {children}
    </Screen>
  );
}

/** Hotel discovery is not open: the way to the plans, and to the saved hotels an ended plan keeps. */
function DiscoveryClosed({ tabBar, keepsSaved }: { tabBar: ReactNode; keepsSaved: boolean }) {
  const link = usePageLink();
  const planNeeded = usePlanNeeded();
  return (
    <HotelsFrame
      tabBar={tabBar}
      trailing={
        keepsSaved ? (
          <Button variant="night" size="sm" icon="heart" {...link("/hotels/saved")}>
            Saved
          </Button>
        ) : undefined
      }
    >
      <EmptyState {...planNeeded} />
    </HotelsFrame>
  );
}

/**
 * Hotel discovery (Module C, App-Search and Portal-Search): search the hotels the subscription unlocks,
 * narrow them, save them, compare them, open one. `/me` decides first: an account without hotel discovery
 * (a client who has not paid yet, or whose plan ended) is pointed to the plans and never searches; one
 * whose wedding AMPM runs keeps that wedding's hotels, as a list.
 *
 *   <HotelsScreen tabBar={<AppTabBar />} start={{ destinationId, guests: 300 }} />
 */
export function HotelsScreen({ tabBar, start = {} }: HotelsScreenProps) {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.isPending)
    return (
      <HotelsFrame tabBar={tabBar}>
        <HotelCardsLoading testID="hotels-loading" />
      </HotelsFrame>
    );
  if (!me.data)
    return (
      <HotelsFrame tabBar={tabBar}>
        <QueryErrorState
          error={me.error}
          onRetry={() => void me.refetch()}
          onSignIn={goToSignIn}
          signIn={DISCOVERY_SIGN_IN}
        />
      </HotelsFrame>
    );
  if (!canBrowseHotels(me.data))
    return (
      <DiscoveryClosed
        tabBar={tabBar}
        keepsSaved={me.data.entitlements.modules.includes("saved_hotels")}
      />
    );
  if (me.data.principal.type === "client" && !isDiscoveryActive(me.data))
    return <WeddingHotelsPage tabBar={tabBar} me={me.data} />;
  return <HotelSearchPage tabBar={tabBar} start={start} me={me.data} />;
}

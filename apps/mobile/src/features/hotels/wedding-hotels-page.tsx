import type { ReactNode } from "react";

import { useHotels } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { EmptyState, Screen, ScreenHeader } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { useHotelPagePermissions } from "./hotel-actions";
import { HotelResults } from "./hotel-results";
import { usePlanNeeded } from "./use-plan-needed";
import { useWeddingFacts } from "./use-wedding-facts";

export interface WeddingHotelsPageProps {
  readonly tabBar?: ReactNode;
  readonly me: MeResponse;
}

/** Before AMPM has put a hotel on the wedding: what comes here, and the plan that opens them all. */
function NoneYet() {
  const planNeeded = usePlanNeeded({
    icon: "hotel",
    title: "No hotels here yet",
    description: "AMPM puts your wedding’s hotels here. A plan opens every hotel.",
  });
  return <EmptyState {...planNeeded} />;
}

/**
 * The hotels of the client's own wedding, for one with no plan running (permission-matrix §3, D-311): the
 * few AMPM put on it, so there is nothing to search or to narrow. With a plan the search finds them among
 * all the others.
 *
 *   <WeddingHotelsPage me={me} tabBar={<AppTabBar />} />
 */
export function WeddingHotelsPage({ tabBar, me }: WeddingHotelsPageProps) {
  const link = usePageLink();
  const hotels = useHotels();
  const { canSave } = useHotelPagePermissions();
  const { guests } = useWeddingFacts(me.entitlements.modules.includes("hotel_assistance"));
  const isEmpty = !hotels.isPending && !hotels.isError && hotels.items.length === 0;
  return (
    <Screen
      tabBar={tabBar}
      width="split"
      header={<ScreenHeader size="display" title="Your wedding’s hotels" />}
    >
      {isEmpty ? (
        <NoneYet />
      ) : (
        <HotelResults
          hotels={hotels}
          linkTo={(id) => link({ pathname: "/hotels/[id]", params: { id } })}
          guests={guests}
          canSave={canSave}
        />
      )}
    </Screen>
  );
}

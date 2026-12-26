import type { ReactNode } from "react";

import { Screen, ScreenHeader } from "@ampm/ui";

import { useIsNewLook } from "@/navigation/use-is-new-look";

import { parseFreshness, type FreshnessParam } from "./hotel-catalogue-filters";
import { HotelsOldPage } from "./hotels-old-page";
import { HotelsPage } from "./hotels-page";
import { TableLoading } from "./table-card";

export interface HotelsListScreenProps {
  readonly tabBar?: ReactNode;
  /** The `freshness` search param (TW-21; the dashboard's card opens `stale`), or null for none. */
  readonly freshness?: FreshnessParam;
}

/**
 * The hotels page (Admin-Hotels, TW-21) as the person's look has it: the page of the team's new look, or the one before
 * it. How many hotels there are, a search, the filters, and the hotels 50 a page, by name; a row opens the hotel. The
 * Hotel team's and the Super Admin's page, gated on the server.
 *
 *   <HotelsListScreen tabBar={<AppTabBar />} />
 */
export function HotelsListScreen({ tabBar, freshness: param }: HotelsListScreenProps) {
  const freshness = parseFreshness(param);
  const isNewLook = useIsNewLook();
  if (isNewLook === null) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="Hotels" />}>
        <TableLoading testID="hotels-loading" />
      </Screen>
    );
  }
  const page = { tabBar, freshness };
  return isNewLook ? <HotelsPage {...page} /> : <HotelsOldPage {...page} />;
}

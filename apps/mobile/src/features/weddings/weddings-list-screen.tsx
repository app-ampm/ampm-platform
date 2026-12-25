import type { ReactNode } from "react";

import { Screen, ScreenHeader } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { useIsNewLook } from "@/navigation/use-is-new-look";

import { WeddingsOldPage } from "./weddings-old-page";
import { WeddingsPage } from "./weddings-page";

/**
 * TW-30, the weddings, the nearest first, as the person's look has them: the page of the team's new look, or the one
 * before it. Someone who works on some of them sees those alone. The server answers that there is nothing here while
 * weddings are switched off.
 *
 *   <WeddingsListScreen tabBar={<AppTabBar />} />
 */
export function WeddingsListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const isNewLook = useIsNewLook();
  if (isNewLook === null) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="Weddings" />}>
        <TableLoading testID="weddings-loading" />
      </Screen>
    );
  }
  return isNewLook ? <WeddingsPage tabBar={tabBar} /> : <WeddingsOldPage tabBar={tabBar} />;
}

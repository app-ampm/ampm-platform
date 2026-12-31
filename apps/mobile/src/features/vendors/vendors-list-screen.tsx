import type { ReactNode } from "react";

import { Screen, ScreenHeader } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { useIsNewLook } from "@/navigation/use-is-new-look";

import { VendorsOldPage } from "./vendors-old-page";
import { VendorsPage } from "./vendors-page";

/**
 * TW-60, AMPM's vendors by name (D-329), as the person's look has them: the page of the team's new look, or the one
 * before it. They are narrowed by what they do, where AMPM stands with them and the days somebody needs one; the Vendor
 * Coordinator and the Super Admin add them, and change where AMPM stands with many at once. The server answers that
 * there is nothing here while weddings are switched off.
 *
 *   <VendorsListScreen tabBar={<AppTabBar />} />
 */
export function VendorsListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const isNewLook = useIsNewLook();
  if (isNewLook === null) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="All vendors" />}>
        <TableLoading testID="vendors-loading" />
      </Screen>
    );
  }
  return isNewLook ? <VendorsPage tabBar={tabBar} /> : <VendorsOldPage tabBar={tabBar} />;
}

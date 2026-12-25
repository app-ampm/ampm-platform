import type { ReactNode } from "react";

import { Screen, ScreenHeader } from "@ampm/ui";

import { useIsNewLook } from "@/navigation/use-is-new-look";

import { RowsLoading } from "../admin/rows-loading";
import { FinanceOldPage } from "./finance-old-page";
import { FinancePage } from "./finance-page";
import type { FinanceTab } from "./finance-tab";

export interface FinanceScreenProps {
  readonly tabBar?: ReactNode;
  /** The view it opens on (the `tab` search param; the home page's card opens Ends soon). */
  readonly initialTab?: FinanceTab;
}

/**
 * What clients owe and hold on their plans (the subscription report, §5.16), then the money that has come in, as the
 * person's look has it (Admin-Payments, TW-80, D-128). Finance, Sales and the Super Admin may read the first; only
 * Finance and the Super Admin read the second and download the report. A payment is recorded in the shared sheet, for
 * whoever may record one (D-125).
 *
 *   <FinanceScreen tabBar={<AppTabBar />} />
 */
export function FinanceScreen({ tabBar, initialTab = "awaiting" }: FinanceScreenProps) {
  const isNewLook = useIsNewLook();
  if (isNewLook === null) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="Payments" />}>
        <RowsLoading testID="finance-me-loading" />
      </Screen>
    );
  }
  const Page = isNewLook ? FinancePage : FinanceOldPage;
  return <Page tabBar={tabBar} initialTab={initialTab} />;
}

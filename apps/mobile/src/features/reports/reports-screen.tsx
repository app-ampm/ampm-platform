import type { ReactNode } from "react";

import { Screen, ScreenHeader } from "@ampm/ui";

import { useFinanceHome } from "@/features/finance/use-finance-home";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { ReportCards } from "./report-cards";
import { ReportsFrame } from "./reports-frame";

/**
 * The reports a person has (Admin-Reports, TW-83, D-342), each card titled with what its numbers show: the weddings
 * that go on, or those the person is on, and everything ever asked of a hotel.
 *
 *   <ReportsScreen tabBar={<AppTabBar />} />
 */
export function ReportsScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const isListed = useIsListed(useWindowClass().isWide);
  const back = useBackTo(useFinanceHome());
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Reports"
          subtitle="What the numbers say, and what is behind them"
          onBack={isListed ? undefined : back}
        />
      }
      testID="reports"
    >
      <ReportsFrame isTheirs={({ runs = [] }) => runs.length > 0}>
        {({ runs = [], runsFunnel }) => <ReportCards runs={runs} runsFunnel={runsFunnel} />}
      </ReportsFrame>
    </Screen>
  );
}

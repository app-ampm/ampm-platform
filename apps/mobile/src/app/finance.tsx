import { useLocalSearchParams } from "expo-router";

import { FinanceScreen } from "@/features/finance/finance-screen";
import { parseFinanceTab } from "@/features/finance/finance.format";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function FinanceRoute() {
  const tab = parseFinanceTab(useLocalSearchParams<{ tab?: string }>().tab);
  // Keyed by the address's tab, so a link naming another tab opens it even while Finance is mounted.
  return <FinanceScreen key={tab} tabBar={<AppTabBar />} initialTab={tab} />;
}

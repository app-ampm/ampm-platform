import { useLocalSearchParams } from "expo-router";

import { parseOnlyNew } from "@/features/sales/leads-filter";
import { LeadsListScreen } from "@/features/sales/leads-list-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function LeadsRoute() {
  const { status } = useLocalSearchParams<{ status?: string }>();
  return <LeadsListScreen tabBar={<AppTabBar />} onlyNew={parseOnlyNew(status)} />;
}

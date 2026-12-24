import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseOnlyNew } from "@/features/sales/leads-filter";
import { AppTabBar } from "@/navigation/app-tab-bar";

const LeadsListScreen = teamScreen("LeadsListScreen");

export default function LeadsRoute() {
  const { status } = useLocalSearchParams<{ status?: string }>();
  return <LeadsListScreen tabBar={<AppTabBar />} onlyNew={parseOnlyNew(status)} />;
}

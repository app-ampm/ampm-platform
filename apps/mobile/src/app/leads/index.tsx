import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const LeadsScreen = teamScreen("LeadsScreen");

export default function LeadsRoute() {
  const { status } = useLocalSearchParams<{ status?: string }>();
  return <LeadsScreen tabBar={<AppTabBar />} status={status} />;
}

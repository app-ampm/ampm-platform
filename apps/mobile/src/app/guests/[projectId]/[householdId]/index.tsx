import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HouseholdScreen = teamScreen("HouseholdScreen");

export default function HouseholdRoute() {
  const { projectId, householdId } = useLocalSearchParams<{
    projectId: string;
    householdId: string;
  }>();
  return <HouseholdScreen projectId={projectId} householdId={householdId} tabBar={<AppTabBar />} />;
}

import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingScreen = teamScreen("WeddingScreen");

export default function RosterRoute() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return <WeddingScreen projectId={projectId} section="roster" tabBar={<AppTabBar />} />;
}

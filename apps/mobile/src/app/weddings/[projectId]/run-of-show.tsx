import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingScreen = teamScreen("WeddingScreen");

export default function RunOfShowRoute() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return <WeddingScreen projectId={projectId} section="run-of-show" tabBar={<AppTabBar />} />;
}

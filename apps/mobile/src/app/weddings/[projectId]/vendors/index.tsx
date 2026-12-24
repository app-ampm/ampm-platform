import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingScreen = teamScreen("WeddingScreen");

export default function WeddingVendorsRoute() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return <WeddingScreen projectId={projectId} section="vendors" tabBar={<AppTabBar />} />;
}

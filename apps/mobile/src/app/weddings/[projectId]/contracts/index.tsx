import { useLocalSearchParams } from "expo-router";

import { WeddingScreen } from "@/features/weddings/wedding-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function WeddingContractsRoute() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return <WeddingScreen projectId={projectId} section="contracts" tabBar={<AppTabBar />} />;
}

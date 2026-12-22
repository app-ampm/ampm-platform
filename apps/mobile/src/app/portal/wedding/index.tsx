import { useLocalSearchParams } from "expo-router";

import { WeddingScreen } from "@/features/portal/wedding-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalWeddingRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <WeddingScreen weddingId={wedding} tabBar={<AppTabBar />} />;
}

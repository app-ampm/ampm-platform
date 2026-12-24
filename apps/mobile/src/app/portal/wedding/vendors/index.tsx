import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingScreen = clientScreen("WeddingScreen");

export default function PortalWeddingVendorsRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <WeddingScreen weddingId={wedding} section="vendors" tabBar={<AppTabBar />} />;
}

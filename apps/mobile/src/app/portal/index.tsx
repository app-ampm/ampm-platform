import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const PortalScreen = clientScreen("PortalScreen");

export default function PortalRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <PortalScreen weddingId={wedding} tabBar={<AppTabBar />} />;
}

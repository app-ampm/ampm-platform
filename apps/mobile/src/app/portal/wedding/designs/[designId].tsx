import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingDesignScreen = clientScreen("WeddingDesignScreen");

export default function PortalDesignRoute() {
  const { designId, wedding } = useLocalSearchParams<{ designId: string; wedding?: string }>();
  return <WeddingDesignScreen designId={designId} weddingId={wedding} tabBar={<AppTabBar />} />;
}

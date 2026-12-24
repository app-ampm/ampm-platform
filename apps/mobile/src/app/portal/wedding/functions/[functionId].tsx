import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingFunctionScreen = clientScreen("WeddingFunctionScreen");

export default function PortalFunctionRoute() {
  const { functionId, wedding } = useLocalSearchParams<{ functionId: string; wedding?: string }>();
  return (
    <WeddingFunctionScreen functionId={functionId} weddingId={wedding} tabBar={<AppTabBar />} />
  );
}

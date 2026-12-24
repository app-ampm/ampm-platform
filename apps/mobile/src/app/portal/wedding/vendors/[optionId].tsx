import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingVendorScreen = clientScreen("WeddingVendorScreen");

export default function PortalVendorRoute() {
  const { optionId, wedding } = useLocalSearchParams<{ optionId: string; wedding?: string }>();
  return <WeddingVendorScreen optionId={optionId} weddingId={wedding} tabBar={<AppTabBar />} />;
}

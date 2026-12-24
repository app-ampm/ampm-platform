import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingVendorChoiceScreen = clientScreen("WeddingVendorChoiceScreen");

export default function PortalVendorChoiceRoute() {
  const { work, wedding } = useLocalSearchParams<{ work?: string; wedding?: string }>();
  return (
    <WeddingVendorChoiceScreen workKey={work ?? ""} weddingId={wedding} tabBar={<AppTabBar />} />
  );
}

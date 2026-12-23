import { useLocalSearchParams } from "expo-router";

import { WeddingVendorScreen } from "@/features/portal/wedding-vendor-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalVendorRoute() {
  const { optionId, wedding } = useLocalSearchParams<{ optionId: string; wedding?: string }>();
  return <WeddingVendorScreen optionId={optionId} weddingId={wedding} tabBar={<AppTabBar />} />;
}

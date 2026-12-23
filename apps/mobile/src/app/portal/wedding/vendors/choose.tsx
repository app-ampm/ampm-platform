import { useLocalSearchParams } from "expo-router";

import { WeddingVendorChoiceScreen } from "@/features/portal/wedding-vendor-choice-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalVendorChoiceRoute() {
  const { work, wedding } = useLocalSearchParams<{ work?: string; wedding?: string }>();
  return (
    <WeddingVendorChoiceScreen workKey={work ?? ""} weddingId={wedding} tabBar={<AppTabBar />} />
  );
}

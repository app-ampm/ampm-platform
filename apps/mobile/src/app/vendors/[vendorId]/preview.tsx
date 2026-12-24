import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const VendorPreviewScreen = teamScreen("VendorPreviewScreen");

export default function VendorPreviewRoute() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  return <VendorPreviewScreen vendorId={vendorId} tabBar={<AppTabBar />} />;
}

import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const VendorPhotosScreen = teamScreen("VendorPhotosScreen");

export default function VendorPhotosRoute() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  return <VendorPhotosScreen vendorId={vendorId} tabBar={<AppTabBar />} />;
}

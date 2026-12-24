import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const VendorScreen = teamScreen("VendorScreen");

export default function VendorRoute() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  return <VendorScreen vendorId={vendorId} tabBar={<AppTabBar />} />;
}

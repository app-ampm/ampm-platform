import { useLocalSearchParams } from "expo-router";

import { VendorScreen } from "@/features/vendors/vendor-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function VendorRoute() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  return <VendorScreen vendorId={vendorId} tabBar={<AppTabBar />} />;
}

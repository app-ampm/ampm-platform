import { useLocalSearchParams } from "expo-router";

import { VendorPhotosScreen } from "@/features/vendors/vendor-photos-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function VendorPhotosRoute() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  return <VendorPhotosScreen vendorId={vendorId} tabBar={<AppTabBar />} />;
}

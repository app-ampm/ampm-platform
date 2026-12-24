import { useLocalSearchParams } from "expo-router";

import { VendorPreviewScreen } from "@/features/vendors/vendor-preview-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function VendorPreviewRoute() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  return <VendorPreviewScreen vendorId={vendorId} tabBar={<AppTabBar />} />;
}

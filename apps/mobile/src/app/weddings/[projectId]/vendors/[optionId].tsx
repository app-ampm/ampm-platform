import { useLocalSearchParams } from "expo-router";

import { VendorOptionScreen } from "@/features/wedding-vendors/vendor-option-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function WeddingVendorRoute() {
  const { projectId, optionId } = useLocalSearchParams<{ projectId: string; optionId: string }>();
  // Another vendor is another page: a sheet open on the last one never carries over to it.
  return (
    <VendorOptionScreen
      key={optionId}
      projectId={projectId}
      optionId={optionId}
      tabBar={<AppTabBar />}
    />
  );
}

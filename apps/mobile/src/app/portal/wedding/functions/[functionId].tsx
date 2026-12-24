import { useLocalSearchParams } from "expo-router";

import { WeddingFunctionScreen } from "@/features/portal/wedding-function-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalFunctionRoute() {
  const { functionId, wedding } = useLocalSearchParams<{ functionId: string; wedding?: string }>();
  return (
    <WeddingFunctionScreen functionId={functionId} weddingId={wedding} tabBar={<AppTabBar />} />
  );
}

import { useLocalSearchParams } from "expo-router";

import { WeddingDesignScreen } from "@/features/portal/wedding-design-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalDesignRoute() {
  const { designId, wedding } = useLocalSearchParams<{ designId: string; wedding?: string }>();
  return <WeddingDesignScreen designId={designId} weddingId={wedding} tabBar={<AppTabBar />} />;
}

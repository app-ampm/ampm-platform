import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingMenuScreen = clientScreen("WeddingMenuScreen");

export default function PortalMenuRoute() {
  const { menuId, wedding } = useLocalSearchParams<{
    menuId: string;
    wedding?: string;
  }>();
  return <WeddingMenuScreen menuId={menuId} weddingId={wedding} tabBar={<AppTabBar />} />;
}

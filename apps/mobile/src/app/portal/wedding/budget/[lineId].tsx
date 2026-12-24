import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingBudgetLineScreen = clientScreen("WeddingBudgetLineScreen");

export default function PortalBudgetLineRoute() {
  const { lineId, wedding } = useLocalSearchParams<{ lineId: string; wedding?: string }>();
  return <WeddingBudgetLineScreen lineId={lineId} weddingId={wedding} tabBar={<AppTabBar />} />;
}

import { useLocalSearchParams } from "expo-router";

import { WeddingBudgetLineScreen } from "@/features/portal/wedding-budget-line-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalBudgetLineRoute() {
  const { lineId, wedding } = useLocalSearchParams<{ lineId: string; wedding?: string }>();
  return <WeddingBudgetLineScreen lineId={lineId} weddingId={wedding} tabBar={<AppTabBar />} />;
}

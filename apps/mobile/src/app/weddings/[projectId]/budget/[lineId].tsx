import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const BudgetLineScreen = teamScreen("BudgetLineScreen");

export default function WeddingBudgetLineRoute() {
  const { projectId, lineId } = useLocalSearchParams<{ projectId: string; lineId: string }>();
  // Another line is another page: a form open on the last one never carries over to it.
  return (
    <BudgetLineScreen key={lineId} projectId={projectId} lineId={lineId} tabBar={<AppTabBar />} />
  );
}

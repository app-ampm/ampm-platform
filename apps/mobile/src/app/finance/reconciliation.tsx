import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ReconciliationScreen = teamScreen("ReconciliationScreen");

export default function ReconciliationRoute() {
  return <ReconciliationScreen tabBar={<AppTabBar />} />;
}

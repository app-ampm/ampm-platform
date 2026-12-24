import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const DashboardScreen = teamScreen("DashboardScreen");

export default function HomeRoute() {
  return <DashboardScreen tabBar={<AppTabBar />} />;
}

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ReportsScreen = teamScreen("ReportsScreen");

export default function ReportsRoute() {
  return <ReportsScreen tabBar={<AppTabBar />} />;
}

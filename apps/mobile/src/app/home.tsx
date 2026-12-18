import { DashboardScreen } from "@/features/dashboard/dashboard-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function HomeRoute() {
  return <DashboardScreen tabBar={<AppTabBar />} />;
}

import { ReportsScreen } from "@/features/reports/reports-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function ReportsRoute() {
  return <ReportsScreen tabBar={<AppTabBar />} />;
}

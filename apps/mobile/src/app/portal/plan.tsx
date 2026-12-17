import { PlanScreen } from "@/features/portal/plan-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalPlanRoute() {
  return <PlanScreen tabBar={<AppTabBar />} />;
}

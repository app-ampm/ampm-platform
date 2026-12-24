import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const PlanScreen = clientScreen("PlanScreen");

export default function PortalPlanRoute() {
  return <PlanScreen tabBar={<AppTabBar />} />;
}

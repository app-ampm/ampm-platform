import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const PlansScreen = teamScreen("PlansScreen");

export default function PlansRoute() {
  return <PlansScreen tabBar={<AppTabBar />} />;
}

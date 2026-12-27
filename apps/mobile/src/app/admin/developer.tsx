import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const DeveloperScreen = teamScreen("DeveloperScreen");

export default function DeveloperRoute() {
  return <DeveloperScreen tabBar={<AppTabBar />} />;
}

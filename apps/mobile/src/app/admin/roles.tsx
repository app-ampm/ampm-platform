import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const RolesScreen = teamScreen("RolesScreen");

export default function RolesRoute() {
  return <RolesScreen tabBar={<AppTabBar />} />;
}

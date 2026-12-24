import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ConfigurationScreen = teamScreen("ConfigurationScreen");

export default function ConfigurationRoute() {
  return <ConfigurationScreen tabBar={<AppTabBar />} />;
}

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const DestinationsScreen = teamScreen("DestinationsScreen");

export default function DestinationsRoute() {
  return <DestinationsScreen tabBar={<AppTabBar />} />;
}

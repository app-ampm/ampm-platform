import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingsListScreen = teamScreen("WeddingsListScreen");

export default function WeddingsRoute() {
  return <WeddingsListScreen tabBar={<AppTabBar />} />;
}

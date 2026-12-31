import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HelpScreen = teamScreen("HelpScreen");

export default function HelpRoute() {
  return <HelpScreen tabBar={<AppTabBar />} />;
}

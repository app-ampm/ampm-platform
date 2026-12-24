import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const InfoRequestsScreen = teamScreen("InfoRequestsScreen");

export default function InfoRequestsRoute() {
  return <InfoRequestsScreen tabBar={<AppTabBar />} />;
}

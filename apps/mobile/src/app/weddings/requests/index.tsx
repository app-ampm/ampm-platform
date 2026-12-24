import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const TeamRequestsScreen = teamScreen("TeamRequestsScreen");

/** TW-42 across the weddings: what every family asks of AMPM. */
export default function TeamRequestsRoute() {
  return <TeamRequestsScreen tabBar={<AppTabBar />} />;
}

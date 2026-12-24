import { TeamRequestsScreen } from "@/features/wedding-requests/team-requests-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

/** TW-42 across the weddings: what every family asks of AMPM. */
export default function TeamRequestsRoute() {
  return <TeamRequestsScreen tabBar={<AppTabBar />} />;
}

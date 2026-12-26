import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const CleanUpsScreen = teamScreen("CleanUpsScreen");

export default function HotelRetentionRoute() {
  return <CleanUpsScreen tabBar={<AppTabBar />} />;
}

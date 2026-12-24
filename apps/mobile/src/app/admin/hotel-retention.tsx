import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const RetentionScreen = teamScreen("RetentionScreen");

export default function HotelRetentionRoute() {
  return <RetentionScreen tabBar={<AppTabBar />} />;
}

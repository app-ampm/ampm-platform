import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const NotificationsLogScreen = teamScreen("NotificationsLogScreen");

export default function NotificationsLogRoute() {
  return <NotificationsLogScreen tabBar={<AppTabBar />} />;
}

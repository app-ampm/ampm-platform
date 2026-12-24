import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const NotificationTemplatesScreen = teamScreen("NotificationTemplatesScreen");

export default function NotificationTemplatesRoute() {
  return <NotificationTemplatesScreen tabBar={<AppTabBar />} />;
}

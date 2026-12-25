import { NotificationPreferencesScreen } from "@/areas/shared";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function NotificationPreferencesRoute() {
  return <NotificationPreferencesScreen tabBar={<AppTabBar />} />;
}

import { NotificationPreferencesScreen } from "@/features/notifications/notification-preferences-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function NotificationPreferencesRoute() {
  return <NotificationPreferencesScreen tabBar={<AppTabBar />} />;
}

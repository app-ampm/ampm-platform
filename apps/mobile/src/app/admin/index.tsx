import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const AdminConsoleScreen = teamScreen("AdminConsoleScreen");

export default function AdminRoute() {
  return <AdminConsoleScreen tabBar={<AppTabBar />} />;
}

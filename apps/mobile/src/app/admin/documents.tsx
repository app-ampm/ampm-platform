import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const DocumentsAdminScreen = teamScreen("DocumentsAdminScreen");

export default function DocumentsAdminRoute() {
  return <DocumentsAdminScreen tabBar={<AppTabBar />} />;
}

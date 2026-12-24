import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const AuditLogScreen = teamScreen("AuditLogScreen");

export default function AuditLogRoute() {
  return <AuditLogScreen tabBar={<AppTabBar />} />;
}

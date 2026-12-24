import { ApprovalsTab } from "@/features/portal/approvals-tab";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalDecidedRoute() {
  return <ApprovalsTab isDecided tabBar={<AppTabBar />} />;
}

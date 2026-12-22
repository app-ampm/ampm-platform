import { ApprovalsTab } from "@/features/portal/approvals-tab";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalApprovalsRoute() {
  return <ApprovalsTab tabBar={<AppTabBar />} />;
}

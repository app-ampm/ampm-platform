import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ApprovalsTab = clientScreen("ApprovalsTab");

export default function PortalApprovalsRoute() {
  return <ApprovalsTab tabBar={<AppTabBar />} />;
}

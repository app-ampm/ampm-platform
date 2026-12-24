import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ApprovalsTab = clientScreen("ApprovalsTab");

export default function PortalDecidedRoute() {
  return <ApprovalsTab isDecided tabBar={<AppTabBar />} />;
}

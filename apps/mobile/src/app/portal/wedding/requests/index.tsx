import { RequestsPage } from "@/features/portal/requests-pages";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalRequestsRoute() {
  return <RequestsPage tabBar={<AppTabBar />} />;
}

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const RequestsPage = clientScreen("RequestsPage");

export default function PortalRequestsRoute() {
  return <RequestsPage tabBar={<AppTabBar />} />;
}

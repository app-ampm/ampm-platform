import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const PortalScreen = clientScreen("PortalScreen");

export default function PortalRoute() {
  return <PortalScreen tabBar={<AppTabBar />} />;
}

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingDetailsScreen = clientScreen("WeddingDetailsScreen");

export default function PortalWeddingDetailsRoute() {
  return <WeddingDetailsScreen tabBar={<AppTabBar />} />;
}

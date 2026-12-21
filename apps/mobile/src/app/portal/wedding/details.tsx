import { WeddingDetailsScreen } from "@/features/portal/wedding-details-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalWeddingDetailsRoute() {
  return <WeddingDetailsScreen tabBar={<AppTabBar />} />;
}

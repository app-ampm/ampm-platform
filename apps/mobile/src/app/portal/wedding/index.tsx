import { WeddingScreen } from "@/features/portal/wedding-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalWeddingRoute() {
  return <WeddingScreen tabBar={<AppTabBar />} />;
}

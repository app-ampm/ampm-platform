import { WeddingsListScreen } from "@/features/weddings/weddings-list-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function WeddingsRoute() {
  return <WeddingsListScreen tabBar={<AppTabBar />} />;
}

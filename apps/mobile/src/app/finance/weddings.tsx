import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const OwedScreen = teamScreen("OwedScreen");

export default function WeddingPaymentsAllRoute() {
  return <OwedScreen tabBar={<AppTabBar />} />;
}

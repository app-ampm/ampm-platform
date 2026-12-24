import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const VendorsListScreen = teamScreen("VendorsListScreen");

export default function VendorsRoute() {
  return <VendorsListScreen tabBar={<AppTabBar />} />;
}

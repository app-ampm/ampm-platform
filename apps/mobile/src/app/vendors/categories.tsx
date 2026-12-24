import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const VendorCategoriesScreen = teamScreen("VendorCategoriesScreen");

export default function VendorCategoriesRoute() {
  return <VendorCategoriesScreen tabBar={<AppTabBar />} />;
}

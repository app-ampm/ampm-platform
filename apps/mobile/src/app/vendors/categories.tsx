import { VendorCategoriesScreen } from "@/features/vendors/vendor-categories-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function VendorCategoriesRoute() {
  return <VendorCategoriesScreen tabBar={<AppTabBar />} />;
}

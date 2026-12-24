import { VendorsListScreen } from "@/features/vendors/vendors-list-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function VendorsRoute() {
  return <VendorsListScreen tabBar={<AppTabBar />} />;
}

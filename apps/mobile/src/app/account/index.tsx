import { AccountScreen } from "@/areas/shared";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function AccountRoute() {
  return <AccountScreen tabBar={<AppTabBar />} />;
}

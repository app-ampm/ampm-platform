import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const AccountsListScreen = teamScreen("AccountsListScreen");

export default function AccountsRoute() {
  return <AccountsListScreen tabBar={<AppTabBar />} />;
}

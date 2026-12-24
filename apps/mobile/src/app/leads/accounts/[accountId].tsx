import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const AccountDetailScreen = teamScreen("AccountDetailScreen");

export default function AccountDetailRoute() {
  const { accountId } = useLocalSearchParams<{ accountId: string }>();
  return <AccountDetailScreen accountId={accountId} tabBar={<AppTabBar />} />;
}

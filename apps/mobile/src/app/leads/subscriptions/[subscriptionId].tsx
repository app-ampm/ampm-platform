import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const SubscriptionDetailScreen = teamScreen("SubscriptionDetailScreen");

export default function SubscriptionDetailRoute() {
  const { subscriptionId } = useLocalSearchParams<{ subscriptionId: string }>();
  return <SubscriptionDetailScreen subscriptionId={subscriptionId} tabBar={<AppTabBar />} />;
}

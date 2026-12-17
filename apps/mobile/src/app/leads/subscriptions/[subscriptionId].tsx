import { useLocalSearchParams } from "expo-router";

import { SubscriptionDetailScreen } from "@/features/subscriptions/subscription-detail-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function SubscriptionDetailRoute() {
  const { subscriptionId } = useLocalSearchParams<{ subscriptionId: string }>();
  return <SubscriptionDetailScreen subscriptionId={subscriptionId} tabBar={<AppTabBar />} />;
}

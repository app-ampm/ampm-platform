import { useLocalSearchParams } from "expo-router";

import { WeddingPaymentScreen } from "@/features/portal/wedding-payment-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function PortalPaymentRoute() {
  const { milestoneId } = useLocalSearchParams<{ milestoneId: string }>();
  return (
    <WeddingPaymentScreen key={milestoneId} milestoneId={milestoneId} tabBar={<AppTabBar />} />
  );
}

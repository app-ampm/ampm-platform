import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const WeddingPaymentScreen = clientScreen("WeddingPaymentScreen");

export default function PortalPaymentRoute() {
  const { milestoneId } = useLocalSearchParams<{ milestoneId: string }>();
  return (
    <WeddingPaymentScreen key={milestoneId} milestoneId={milestoneId} tabBar={<AppTabBar />} />
  );
}

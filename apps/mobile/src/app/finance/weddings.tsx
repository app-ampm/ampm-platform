import { OwedScreen } from "@/features/wedding-payments/owed-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function WeddingPaymentsAllRoute() {
  return <OwedScreen tabBar={<AppTabBar />} />;
}

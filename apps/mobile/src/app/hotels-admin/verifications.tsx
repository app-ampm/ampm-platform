import { VerificationQueueScreen } from "@/features/hotels-admin/verification-queue-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function VerificationQueueRoute() {
  return <VerificationQueueScreen tabBar={<AppTabBar />} />;
}

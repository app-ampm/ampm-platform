import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const VerificationQueueScreen = teamScreen("VerificationQueueScreen");

export default function VerificationQueueRoute() {
  return <VerificationQueueScreen tabBar={<AppTabBar />} />;
}

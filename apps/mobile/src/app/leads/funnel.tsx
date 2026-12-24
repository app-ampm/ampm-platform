import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const LeadFunnelScreen = teamScreen("LeadFunnelScreen");

export default function LeadFunnelRoute() {
  return <LeadFunnelScreen tabBar={<AppTabBar />} />;
}

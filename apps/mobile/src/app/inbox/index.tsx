import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const InboxScreen = teamScreen("InboxScreen");

export default function InboxRoute() {
  return <InboxScreen tabBar={<AppTabBar />} />;
}

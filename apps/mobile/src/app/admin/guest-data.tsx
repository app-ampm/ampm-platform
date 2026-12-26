import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const GuestDataScreen = teamScreen("GuestDataScreen");

export default function GuestDataRoute() {
  return <GuestDataScreen tabBar={<AppTabBar />} />;
}

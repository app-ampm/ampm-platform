import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const StaffUsersScreen = teamScreen("StaffUsersScreen");

export default function StaffUsersRoute() {
  return <StaffUsersScreen tabBar={<AppTabBar />} />;
}

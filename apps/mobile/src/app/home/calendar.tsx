import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const CalendarScreen = teamScreen("CalendarScreen");

/** TW-02, the team's calendar. */
export default function CalendarRoute() {
  return <CalendarScreen tabBar={<AppTabBar />} />;
}

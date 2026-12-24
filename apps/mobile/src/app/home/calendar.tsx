import { CalendarScreen } from "@/features/calendar/calendar-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

/** TW-02, the team's calendar. */
export default function CalendarRoute() {
  return <CalendarScreen tabBar={<AppTabBar />} />;
}

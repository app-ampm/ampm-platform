import { RetentionScreen } from "@/features/hotel-intake-admin/retention-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function HotelRetentionRoute() {
  return <RetentionScreen tabBar={<AppTabBar />} />;
}

import { ContributorsScreen } from "@/features/hotel-intake-admin/contributors-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function HotelContributorsRoute() {
  return <ContributorsScreen tabBar={<AppTabBar />} />;
}

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ContributorsScreen = teamScreen("ContributorsScreen");

export default function HotelContributorsRoute() {
  return <ContributorsScreen tabBar={<AppTabBar />} />;
}

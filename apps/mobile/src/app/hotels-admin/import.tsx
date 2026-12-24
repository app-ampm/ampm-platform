import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HotelImportScreen = teamScreen("HotelImportScreen");

export default function HotelImportRoute() {
  return <HotelImportScreen tabBar={<AppTabBar />} />;
}

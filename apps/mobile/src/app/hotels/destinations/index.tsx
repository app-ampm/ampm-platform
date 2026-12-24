import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HotelDestinationsScreen = clientScreen("HotelDestinationsScreen");

export default function DestinationsRoute() {
  return <HotelDestinationsScreen tabBar={<AppTabBar />} />;
}

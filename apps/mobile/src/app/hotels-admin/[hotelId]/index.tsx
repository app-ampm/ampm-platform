import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HotelMediaScreen = teamScreen("HotelMediaScreen");

export default function HotelMediaRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelMediaScreen hotelId={hotelId} tabBar={<AppTabBar />} />;
}

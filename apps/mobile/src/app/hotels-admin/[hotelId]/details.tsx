import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HotelDetailsScreen = teamScreen("HotelDetailsScreen");

export default function HotelDetailsRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelDetailsScreen hotelId={hotelId} tabBar={<AppTabBar />} />;
}

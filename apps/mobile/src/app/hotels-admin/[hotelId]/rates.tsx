import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HotelRatesScreen = teamScreen("HotelRatesScreen");

export default function HotelRatesRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelRatesScreen hotelId={hotelId} tabBar={<AppTabBar />} />;
}

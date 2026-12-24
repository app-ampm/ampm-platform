import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HotelReferencesScreen = teamScreen("HotelReferencesScreen");

export default function HotelReferencesRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelReferencesScreen hotelId={hotelId} tabBar={<AppTabBar />} />;
}

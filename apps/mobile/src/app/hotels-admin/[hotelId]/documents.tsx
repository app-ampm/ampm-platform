import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const HotelDocumentsScreen = teamScreen("HotelDocumentsScreen");

export default function HotelDocumentsRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelDocumentsScreen hotelId={hotelId} tabBar={<AppTabBar />} />;
}

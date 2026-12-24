import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const HotelProfileScreen = teamScreen("HotelProfileScreen");

export default function EditHotelRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelProfileScreen hotelId={hotelId} />;
}

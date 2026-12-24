import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";

const HotelDetailScreen = clientScreen("HotelDetailScreen");

export default function HotelRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HotelDetailScreen hotelId={id} />;
}

import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";

const HotelClientPreviewScreen = teamScreen("HotelClientPreviewScreen");

export default function HotelClientPreviewRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelClientPreviewScreen hotelId={hotelId} />;
}

import { useLocalSearchParams } from "expo-router";

import { HotelProfileScreen } from "@/features/hotels-admin/hotel-profile-screen";

export default function EditHotelRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelProfileScreen hotelId={hotelId} />;
}

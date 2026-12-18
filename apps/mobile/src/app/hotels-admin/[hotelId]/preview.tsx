import { useLocalSearchParams } from "expo-router";

import { HotelClientPreviewScreen } from "@/features/hotels-admin/hotel-client-preview-screen";

export default function HotelClientPreviewRoute() {
  const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
  return <HotelClientPreviewScreen hotelId={hotelId} />;
}

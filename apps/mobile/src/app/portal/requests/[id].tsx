import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";

const RequestDetailScreen = clientScreen("RequestDetailScreen");

export default function RequestDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RequestDetailScreen enquiryId={id} />;
}

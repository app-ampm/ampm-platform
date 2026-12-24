import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";

const RequestPage = clientScreen("RequestPage");

export default function PortalRequestRoute() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  return <RequestPage requestId={requestId} />;
}

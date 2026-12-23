import { useLocalSearchParams } from "expo-router";

import { RequestPage } from "@/features/portal/requests-pages";

export default function PortalRequestRoute() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  return <RequestPage requestId={requestId} />;
}

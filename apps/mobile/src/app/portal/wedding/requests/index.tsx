import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const RequestsPage = clientScreen("RequestsPage");

export default function PortalRequestsRoute() {
  const { wedding } = useLocalSearchParams<{ wedding?: string }>();
  return <RequestsPage weddingId={wedding} tabBar={<AppTabBar />} />;
}

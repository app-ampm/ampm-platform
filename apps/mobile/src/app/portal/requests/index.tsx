import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const RequestsListScreen = clientScreen("RequestsListScreen");

export default function RequestsRoute() {
  return <RequestsListScreen tabBar={<AppTabBar />} />;
}

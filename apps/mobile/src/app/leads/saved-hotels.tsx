import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ClientSavedHotelsScreen = teamScreen("ClientSavedHotelsScreen");

export default function ClientSavedHotelsRoute() {
  return <ClientSavedHotelsScreen tabBar={<AppTabBar />} />;
}

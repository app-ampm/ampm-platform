import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const SavedHotelsScreen = clientScreen("SavedHotelsScreen");

export default function SavedHotelsRoute() {
  return <SavedHotelsScreen tabBar={<AppTabBar />} />;
}

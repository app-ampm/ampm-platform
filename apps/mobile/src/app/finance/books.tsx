import { teamScreen } from "@/areas/team";
import { AppTabBar } from "@/navigation/app-tab-bar";

const BooksScreen = teamScreen("BooksScreen");

export default function BooksRoute() {
  return <BooksScreen tabBar={<AppTabBar />} />;
}

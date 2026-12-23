import { BooksScreen } from "@/features/books/books-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function BooksRoute() {
  return <BooksScreen tabBar={<AppTabBar />} />;
}

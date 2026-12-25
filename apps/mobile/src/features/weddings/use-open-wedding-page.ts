import { useRouter } from "expo-router";

import { useAreaNavigation } from "@/navigation/use-area-navigation";

import type { WeddingHere } from "./wedding-here";
import { WEDDING_PAGES } from "./wedding-pages";

/**
 * What pressing a page of the wedding's menu does. The page takes the place of the one that shows, so back returns to the
 * weddings however many were looked at, and Overview comes up again where it lies beneath. From the form that
 * changes the wedding it is a press of the menu like any other, which loses nothing that was typed.
 *
 *   <PageList pages={items} onSelect={useOpenWeddingPage(here)} … />
 */
export function useOpenWeddingPage({ projectId, section, on }: WeddingHere): (key: string) => void {
  const router = useRouter();
  const { open } = useAreaNavigation();
  return (key) => {
    const page = WEDDING_PAGES.find(({ value }) => value === key);
    if (!page || (on === "page" && page.value === section)) return;
    const href = page.hrefOf(projectId);
    if (on === "form") open(href);
    else router.dismissTo(href);
  };
}

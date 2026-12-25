import type { ReactNode } from "react";

import { useWedding } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { PageList, type PageListProps } from "@ampm/ui";

import { useAreaNavigation } from "@/navigation/use-area-navigation";

import { useOpenWeddingPage } from "./use-open-wedding-page";
import { useWeddingPageItems } from "./use-wedding-page-items";
import type { WeddingHere } from "./wedding-here";

interface WeddingPageListProps {
  readonly here: WeddingHere;
  readonly onHide: () => void;
  /** What stands there for a wedding that can't be read: the pages of the place. */
  readonly children: ReactNode;
}

type ListProps = Omit<PageListProps, "place" | "pages">;

function ListOf({ wedding, ...list }: ListProps & { readonly wedding: WeddingProjectStaffView }) {
  return <PageList place={wedding.name} pages={useWeddingPageItems(wedding)} {...list} />;
}

/**
 * The pages of the wedding that is open, in the list beside the team's places: the way back to all the weddings, its
 * name, then what the person may open of it, in groups.
 *
 *   <WeddingPageList here={weddingHere(pathname)} onHide={hide}>{pagesOfThePlace}</WeddingPageList>
 */
export function WeddingPageList({ here, onHide, children }: WeddingPageListProps) {
  const wedding = useWedding(here.projectId);
  const onSelect = useOpenWeddingPage(here);
  const { link } = useAreaNavigation();
  const list = {
    parent: { label: "All weddings", ...link("/weddings") },
    activeKey: here.section,
    onSelect,
    onHide,
    className: "flex-1",
    testID: "wedding-pages",
  };
  if (wedding.data) return <ListOf wedding={wedding.data} {...list} />;
  if (wedding.isError) return children;
  return <PageList place="Wedding" pages={[]} {...list} />;
}

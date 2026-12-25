import type { ReactNode } from "react";

import { useWedding } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { PageChips } from "@ampm/ui";

import { useOpenWeddingPage } from "./use-open-wedding-page";
import { useWeddingPageItems } from "./use-wedding-page-items";
import type { WeddingHere } from "./wedding-here";

interface ChipsProps {
  readonly here: WeddingHere;
}

function ChipsOf({ here, wedding }: ChipsProps & { readonly wedding: WeddingProjectStaffView }) {
  return (
    <PageChips
      place={wedding.name}
      pages={useWeddingPageItems(wedding)}
      activeKey={here.section}
      onSelect={useOpenWeddingPage(here)}
      testID="wedding-pages"
    />
  );
}

interface WeddingPageChipsProps extends ChipsProps {
  /** What stands there for a wedding that can't be read: the pages of the place. */
  readonly children: ReactNode;
}

/**
 * The pages of the wedding that is open in one row, where its list has no room: over its page on a tablet, and over
 * each of its pages but the first on a phone, which has them as tiles (`WeddingPageTiles`).
 *
 *   <WeddingPageChips here={weddingHere(pathname)}>{pagesOfThePlace}</WeddingPageChips>
 */
export function WeddingPageChips({ here, children }: WeddingPageChipsProps) {
  const wedding = useWedding(here.projectId);
  if (wedding.data) return <ChipsOf here={here} wedding={wedding.data} />;
  return wedding.isError ? children : null;
}

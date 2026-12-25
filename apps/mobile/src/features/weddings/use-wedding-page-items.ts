import { useTeamRequestCounts, useWeddingApprovalStanding } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import type { PageMenuItem } from "@ampm/ui";
import type { Href } from "expo-router";

import { useWeddingPages } from "./use-wedding-pages";
import type { WeddingSection } from "./wedding-here";
import type { WeddingPage } from "./wedding-pages";

/** A page of a wedding as the menu draws it: keyed by its section, with its address and what waits there. */
export interface WeddingPageItem extends PageMenuItem, Pick<WeddingPage, "icon"> {
  readonly key: WeddingSection;
  readonly href: Href;
}

/** What waits on the pages of a wedding, asked only for a page the person has. */
function useWaitingOn(
  { id }: Pick<WeddingProjectStaffView, "id">,
  has: (section: WeddingSection) => boolean,
): Readonly<Partial<Record<WeddingSection, Pick<PageMenuItem, "badge" | "count">>>> {
  const requests = useTeamRequestCounts(id, { enabled: has("requests") }).data;
  const approvals = useWeddingApprovalStanding(id, { enabled: has("approvals") }).data;
  return {
    requests: { badge: requests?.forYou },
    approvals: { count: approvals?.counts.waiting },
  };
}

/**
 * The pages of a wedding this person may open, as the list, the row and the tiles take them, with what waits: on
 * gold, what its family asked that is theirs to answer; quietly, how many decisions are with the family.
 *
 *   <PageList place={wedding.name} pages={useWeddingPageItems(wedding)} … />
 */
export function useWeddingPageItems(wedding: WeddingProjectStaffView): readonly WeddingPageItem[] {
  const pages = useWeddingPages(wedding);
  const waiting = useWaitingOn(wedding, (section) => pages.some(({ value }) => value === section));
  return pages.map(({ value, label, icon, group, hrefOf }) => ({
    key: value,
    label,
    icon,
    group,
    href: hrefOf(wedding.id),
    ...waiting[value],
  }));
}

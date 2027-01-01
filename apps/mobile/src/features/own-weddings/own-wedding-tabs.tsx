import { hasSampleWedding, isFeatureOn, useMe } from "@ampm/api-client";
import { GUESTS_FEATURE, type MeResponse } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";
import { useRouter, type Href } from "expo-router";

import { requestsHref } from "@/features/requests/requests.format";

import {
  aboutWeddingHref,
  familyDesignsHref,
  familyFilesHref,
  familyGuestsHref,
  familyInvitationsHref,
  familyMenusHref,
  familyVendorsHref,
  ownWeddingHref,
  weddingBudgetHref,
} from "./own-wedding.format";

/** The parts of the family's wedding, each a page of its own. */
export type OwnWeddingSection =
  | "programme"
  | "designs"
  | "vendors"
  | "budget"
  | "guests"
  | "menus"
  | "invitations"
  | "requests"
  | "files"
  | "about";

const TABS = [
  { value: "about", label: "Overview" },
  { value: "programme", label: "Functions" },
  { value: "designs", label: "Designs" },
  { value: "menus", label: "Menus" },
  { value: "vendors", label: "Vendors" },
  { value: "budget", label: "Budget" },
  { value: "guests", label: "Guests" },
  { value: "invitations", label: "Invitations" },
  { value: "requests", label: "Requests" },
  { value: "files", label: "Files" },
] as const satisfies readonly { readonly value: OwnWeddingSection; readonly label: string }[];

const HREF: Readonly<Record<OwnWeddingSection, (projectId: string) => Href>> = {
  programme: ownWeddingHref,
  designs: familyDesignsHref,
  vendors: familyVendorsHref,
  budget: weddingBudgetHref,
  guests: familyGuestsHref,
  menus: familyMenusHref,
  invitations: familyInvitationsHref,
  requests: requestsHref,
  files: familyFilesHref,
  about: aboutWeddingHref,
};

/** The parts a demo's sample wedding hasn't: they would be refused there (permission-matrix §6). */
const NOT_IN_THE_SAMPLE: readonly OwnWeddingSection[] = ["budget", "invitations", "requests"];

/** What comes with the guests, and isn't there until AMPM has them switched on (D-353). */
const WITH_GUESTS: readonly OwnWeddingSection[] = ["guests", "menus"];

/** The parts there are for whoever is signed in. */
function tabsFor(me: MeResponse | undefined) {
  const isSample = hasSampleWedding(me);
  const hasGuests = me !== undefined && isFeatureOn(me, GUESTS_FEATURE);
  return TABS.filter(
    ({ value }) =>
      (hasGuests || !WITH_GUESTS.includes(value)) &&
      !(isSample && NOT_IN_THE_SAMPLE.includes(value)),
  );
}

/** The page of one part of one of their weddings. */
export const sectionHref = (section: OwnWeddingSection, projectId: string): Href =>
  HREF[section](projectId);

export interface OwnWeddingTabsProps {
  readonly projectId: string;
  /** The part this page shows; its tab is the selected one. */
  readonly section: OwnWeddingSection;
  /** On a page under that part, one function of them: back to all of it. */
  readonly onReselect?: (() => void) | undefined;
}

/**
 * The parts of the family's wedding, under the title of each of them (APortal's pages). A tab replaces the page rather
 * than stacking it, so back leaves the wedding. A demo's sample wedding has no budget, no invitations and no requests, so
 * it has no tab for them.
 *
 *   <OwnWeddingTabs projectId={wedding.id} section="programme" />
 */
export function OwnWeddingTabs({ projectId, section, onReselect }: OwnWeddingTabsProps) {
  const router = useRouter();
  const tabs = tabsFor(useMe().data);
  const open = (value: string): void => {
    const tab = TABS.find((each) => each.value === value);
    if (tab && tab.value !== section) router.replace(sectionHref(tab.value, projectId));
  };
  return (
    <SegmentedControl
      variant="tabs"
      // Ten of them are wider than a phone, and than a tablet held upright.
      scrollable
      accessibilityLabel="Parts of your wedding"
      options={tabs}
      value={section}
      onChange={open}
      {...(onReselect && { onReselect })}
      testID="own-wedding-tabs"
    />
  );
}

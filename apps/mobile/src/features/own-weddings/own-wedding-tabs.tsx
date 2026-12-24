import { hasSampleWedding, useMe } from "@ampm/api-client";
import { SegmentedControl } from "@ampm/ui";
import { useRouter, type Href } from "expo-router";

import { useWindowClass } from "@/navigation/use-window-class";

import {
  aboutWeddingHref,
  familyDesignsHref,
  familyFilesHref,
  familyInvitationsHref,
  familyVendorsHref,
  ownWeddingHref,
  weddingBudgetHref,
} from "./own-wedding.format";

/** The parts of the family's wedding, each a page of its own. Guests join theirs later. */
export type OwnWeddingSection =
  "programme" | "designs" | "vendors" | "budget" | "invitations" | "files" | "about";

const TABS = [
  { value: "programme", label: "Programme" },
  { value: "designs", label: "Designs" },
  { value: "vendors", label: "Vendors" },
  { value: "budget", label: "Budget" },
  { value: "invitations", label: "Invitations" },
  { value: "files", label: "Files" },
  { value: "about", label: "Details" },
] as const satisfies readonly { readonly value: OwnWeddingSection; readonly label: string }[];

const HREF: Readonly<Record<OwnWeddingSection, (projectId: string) => Href>> = {
  programme: ownWeddingHref,
  designs: familyDesignsHref,
  vendors: familyVendorsHref,
  budget: weddingBudgetHref,
  invitations: familyInvitationsHref,
  files: familyFilesHref,
  about: aboutWeddingHref,
};

/** The parts a demo's sample wedding hasn't: they would be refused there (permission-matrix §6). */
const NOT_IN_THE_SAMPLE: readonly OwnWeddingSection[] = ["budget", "invitations"];

/** The page of one part of one of their weddings. */
export const sectionHref = (section: OwnWeddingSection, projectId: string): Href =>
  HREF[section](projectId);

export interface OwnWeddingTabsProps {
  readonly projectId: string;
  /** The part this page shows; its tab is the selected one. */
  readonly section: OwnWeddingSection;
}

/**
 * The parts of the family's wedding (App-Programme's track on a phone, Portal-Wedding's pills at a desk). A
 * tab replaces the page rather than stacking it, so back leaves the wedding. A demo's sample wedding has no
 * budget and no invitations, so it has no tab for either.
 *
 *   <OwnWeddingTabs projectId={wedding.id} section="programme" />
 */
export function OwnWeddingTabs({ projectId, section }: OwnWeddingTabsProps) {
  const router = useRouter();
  const { isWide } = useWindowClass();
  const isSample = hasSampleWedding(useMe().data);
  const tabs = isSample ? TABS.filter(({ value }) => !NOT_IN_THE_SAMPLE.includes(value)) : TABS;
  const open = (value: string): void => {
    const tab = TABS.find((each) => each.value === value);
    if (tab && tab.value !== section) router.replace(sectionHref(tab.value, projectId));
  };
  return (
    <SegmentedControl
      variant={isWide ? "tabs" : "pill"}
      // Seven of them are wider than a phone, and than a tablet held upright.
      scrollable
      accessibilityLabel="Parts of your wedding"
      options={tabs}
      value={section}
      onChange={open}
      testID="own-wedding-tabs"
    />
  );
}

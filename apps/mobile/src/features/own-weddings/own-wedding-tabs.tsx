import { useRouter, type Href } from "expo-router";

import { SegmentedControl } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { aboutWeddingHref, ownWeddingHref } from "./own-wedding.format";

/** The parts of the family's wedding, each a page of its own. Vendors, budget and guests join theirs later. */
export type OwnWeddingSection = "programme" | "about";

const TABS = [
  { value: "programme", label: "Programme" },
  { value: "about", label: "Details" },
] as const satisfies readonly { readonly value: OwnWeddingSection; readonly label: string }[];

const HREF: Readonly<Record<OwnWeddingSection, (projectId: string) => Href>> = {
  programme: ownWeddingHref,
  about: aboutWeddingHref,
};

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
 * tab replaces the page rather than stacking it, so back leaves the wedding.
 *
 *   <OwnWeddingTabs projectId={wedding.id} section="programme" />
 */
export function OwnWeddingTabs({ projectId, section }: OwnWeddingTabsProps) {
  const router = useRouter();
  const { isWide } = useWindowClass();
  const open = (value: string): void => {
    const tab = TABS.find((each) => each.value === value);
    if (tab && tab.value !== section) router.replace(sectionHref(tab.value, projectId));
  };
  return (
    <SegmentedControl
      variant={isWide ? "tabs" : "pill"}
      fullWidth={!isWide}
      accessibilityLabel="Parts of your wedding"
      options={TABS}
      value={section}
      onChange={open}
      testID="own-wedding-tabs"
    />
  );
}

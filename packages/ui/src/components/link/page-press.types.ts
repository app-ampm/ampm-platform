import type { Href } from "expo-router";

/** The address of a page of the app. */
export type PageHref = Href | string;

/** Something that opens a page: its address, and what a plain press does (the app navigates). */
export interface PageLink {
  readonly href: PageHref;
  readonly onPress: () => void;
}

export interface PressTarget {
  /** The page a press opens. In a browser it is then a real link: a new tab, a copied address. */
  readonly href?: PageHref | undefined;
  readonly onPress: () => void;
}

/** The props to spread on a Pressable. */
export interface PagePressProps {
  readonly accessibilityRole: "link" | "button";
  readonly onPress: () => void;
}

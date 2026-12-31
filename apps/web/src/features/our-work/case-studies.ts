import type { PhotoName } from "@ampm/ui/styles";

/** One wedding AMPM ran, told with the family's permission (AsWork, AsCase). */
export interface CaseStudy {
  /** The page's address: `/our-work/[slug]`. */
  readonly slug: string;
  /** "Three days by the lake." */
  readonly title: string;
  /** When it was, and that the family agreed: "February 2026. Shared with the family’s permission." */
  readonly about: string;
  readonly place: string;
  readonly guests: number;
  readonly functions: string;
  readonly length: string;
  /** The wedding's own photographs: the first opens the page. Files of the kit (`packages/ui/assets/photos`). */
  readonly photos: readonly [PhotoName, PhotoName, PhotoName];
  readonly challenge: string;
  readonly strategy: string;
  readonly execution: string;
  readonly results: string;
  /** In the family's own words, a paragraph each. */
  readonly asked: readonly string[];
  /** The hotel, the plan, the guests, the days. */
  readonly built: readonly { readonly title: string; readonly text: string }[];
  /** A line the family approved, and the names only if they agreed to them. */
  readonly quote?: { readonly words: string; readonly names?: string | undefined } | undefined;
}

/**
 * The weddings on /our-work, newest first. Empty until AMPM has one real wedding and the family's permission in writing
 * (OPEN-QUESTIONS.md): the page then says nothing yet, and the menu, the footer, the homepage and the sitemap leave it out.
 */
export const CASE_STUDIES: readonly CaseStudy[] = [];

/** Whether Our Work is shown anywhere: from the first real wedding on. */
export const isOurWorkReady = CASE_STUDIES.length > 0;

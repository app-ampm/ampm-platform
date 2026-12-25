/*
 * The words of the site's not-found and error pages (Web-NotFound; the error page takes its frame), in
 * one place until the public site's i18n arrives.
 */

export const NOT_FOUND_CONTENT = {
  metaTitle: "Page not found · AMPM",
  title: "We can’t find that page",
  body: "It may have moved, or the link may be missing a letter.",
  home: "Go to the home page",
  destinations: "See destinations",
} as const;

/** The error page's words; the guest pages have theirs in each of their languages. */
export interface ErrorWords {
  readonly metaTitle: string;
  readonly title: string;
  readonly body: string;
  readonly retry: string;
  /** The way out. */
  readonly home: string;
}

export const ERROR_CONTENT = {
  metaTitle: "Something went wrong · AMPM",
  title: "We couldn’t load this page",
  body: "It may be a passing problem. Try again, or start from the home page. If it keeps happening, tell us on the contact page.",
  retry: "Try again",
  home: "Go to the home page",
} as const satisfies ErrorWords;
